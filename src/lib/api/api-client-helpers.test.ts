import { AxiosError, AxiosHeaders } from 'axios';
import { it, vi, expect, describe } from 'vitest';

import {
  RefreshQueue,
  getCurrentPath,
  redirectToLogin,
  withRefreshLock,
  isRefreshEndpoint,
  extractBearerToken,
  isPublicAuthEndpoint,
  buildLoginRedirectPath,
  isTerminalRefreshError,
  MissingRefreshTokenError,
} from './api-client-helpers';

describe('api-client helpers', () => {
  it('resolves every queued request and clears the queue', async () => {
    const queue = new RefreshQueue();
    const first = vi.fn();
    const second = vi.fn();

    queue.add({ resolve: first, reject: vi.fn() });
    queue.add({ reject: vi.fn(), resolve: second });
    queue.resolve();
    queue.resolve();

    expect(first).toHaveBeenCalledOnce();
    expect(second).toHaveBeenCalledOnce();
  });

  it('rejects every queued request and clears the queue', () => {
    const queue = new RefreshQueue();
    const firstReject = vi.fn();
    const secondReject = vi.fn();
    const error = new Error('refresh failed');

    queue.add({ resolve: vi.fn(), reject: firstReject });
    queue.add({ resolve: vi.fn(), reject: secondReject });
    queue.reject(error);

    expect(firstReject).toHaveBeenCalledWith(error);
    expect(secondReject).toHaveBeenCalledWith(error);
  });

  it('identifies login, refresh, logout, register, and verification endpoints', () => {
    expect(isRefreshEndpoint('/auth/login')).toBe(true);
    expect(isRefreshEndpoint('/auth/refresh')).toBe(true);
    expect(isRefreshEndpoint('/auth/logout')).toBe(true);
    expect(isRefreshEndpoint('/auth/register')).toBe(true);
    expect(isRefreshEndpoint('/verification/forgot-password')).toBe(true);
    expect(isRefreshEndpoint('/health')).toBe(true);
    expect(isRefreshEndpoint('/users/me')).toBe(false);
    expect(isRefreshEndpoint()).toBe(false);

    expect(isPublicAuthEndpoint('/auth/register')).toBe(true);
    expect(isPublicAuthEndpoint('/verification/email')).toBe(true);
    expect(isPublicAuthEndpoint('/health')).toBe(true);
    expect(isPublicAuthEndpoint('/auth/logout')).toBe(false);
    expect(isPublicAuthEndpoint('/users/me')).toBe(false);
  });

  it('builds safe login redirect URLs without double-wrapping /login', () => {
    expect(buildLoginRedirectPath('/messages?conversation=123')).toBe(
      '/login?redirect=%2Fmessages%3Fconversation%3D123',
    );
    expect(buildLoginRedirectPath('/login')).toBe('/login');
    expect(buildLoginRedirectPath('/login?redirect=%2Fhome')).toBe('/login');
  });

  it('extracts bearer tokens from plain objects and AxiosHeaders', () => {
    expect(extractBearerToken({ Authorization: 'Bearer token-1' })).toBe('token-1');
    expect(extractBearerToken({ authorization: 'bearer token-2' })).toBe('token-2');
    expect(extractBearerToken(new AxiosHeaders({ Authorization: 'Bearer token-3' }))).toBe(
      'token-3',
    );
    expect(extractBearerToken({ Authorization: 'Basic abc' })).toBeNull();
    expect(extractBearerToken(undefined)).toBeNull();
  });

  it('treats only auth rejections and missing refresh token as terminal refresh errors', () => {
    const makeAxiosError = (status?: number) =>
      new AxiosError(
        'err',
        'ERR_BAD_REQUEST',
        undefined,
        undefined,
        status !== undefined
          ? ({ status, data: {}, config: {}, headers: {}, statusText: '' } as never)
          : undefined,
      );

    expect(isTerminalRefreshError(new MissingRefreshTokenError())).toBe(true);
    expect(isTerminalRefreshError(makeAxiosError(400))).toBe(true);
    expect(isTerminalRefreshError(makeAxiosError(401))).toBe(true);
    expect(isTerminalRefreshError(makeAxiosError(403))).toBe(true);
    expect(isTerminalRefreshError(makeAxiosError(429))).toBe(false);
    expect(isTerminalRefreshError(makeAxiosError(500))).toBe(false);
    expect(isTerminalRefreshError(makeAxiosError(undefined))).toBe(false);
    expect(isTerminalRefreshError(new Error('network error'))).toBe(false);
  });

  it('runs task directly when Web Locks API is unavailable', async () => {
    await expect(withRefreshLock(async () => 'ok')).resolves.toBe('ok');
  });

  it('serializes concurrent tasks via localStorage lock when Web Locks API is unavailable', async () => {
    const store = new Map<string, string>();
    const listeners = new Set<(event: StorageEvent) => void>();
    const fakeStorage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
      removeItem: (key: string) => {
        store.delete(key);
        listeners.forEach((listener) => listener({ key } as StorageEvent));
      },
    };
    const originalWindow = globalThis.window;
    const originalNavigator = globalThis.navigator;
    Object.defineProperty(globalThis, 'navigator', { value: {}, configurable: true });
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {
        localStorage: fakeStorage,
        addEventListener: (_: string, listener: (event: StorageEvent) => void) => {
          listeners.add(listener);
        },
        removeEventListener: (_: string, listener: (event: StorageEvent) => void) => {
          listeners.delete(listener);
        },
      },
    });

    try {
      const order: string[] = [];
      let releaseFirst!: () => void;
      const firstStarted = new Promise<void>((resolve) => {
        void withRefreshLock(async () => {
          order.push('first:start');
          resolve();
          await new Promise<void>((done) => {
            releaseFirst = done;
          });
          order.push('first:end');
          return 'first';
        });
      });

      await firstStarted;
      const secondPromise = withRefreshLock(async () => {
        order.push('second:start');
        return 'second';
      });

      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(order).toEqual(['first:start']);

      releaseFirst();
      await expect(secondPromise).resolves.toBe('second');
      expect(order).toEqual(['first:start', 'first:end', 'second:start']);
      expect(store.size).toBe(0);
    } finally {
      Object.defineProperty(globalThis, 'window', { configurable: true, value: originalWindow });
      Object.defineProperty(globalThis, 'navigator', {
        configurable: true,
        value: originalNavigator,
      });
    }
  });

  it('reclaims an expired localStorage lock', async () => {
    const store = new Map<string, string>([
      ['gia-pha-auth-refresh-lock', JSON.stringify({ expiresAt: 1, owner: 'crashed-tab' })],
    ]);
    const originalWindow = globalThis.window;
    const originalNavigator = globalThis.navigator;
    Object.defineProperty(globalThis, 'navigator', { value: {}, configurable: true });
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        localStorage: {
          removeItem: (key: string) => store.delete(key),
          getItem: (key: string) => store.get(key) ?? null,
          setItem: (key: string, value: string) => store.set(key, value),
        },
      },
    });

    try {
      await expect(withRefreshLock(async () => 'recovered')).resolves.toBe('recovered');
      expect(store.size).toBe(0);
    } finally {
      Object.defineProperty(globalThis, 'window', { configurable: true, value: originalWindow });
      Object.defineProperty(globalThis, 'navigator', {
        configurable: true,
        value: originalNavigator,
      });
    }
  });

  it('does not redirect during server-side execution', () => {
    expect(() => redirectToLogin('/sessions')).not.toThrow();
  });

  it('returns the server fallback path', () => {
    expect(getCurrentPath()).toBe('/');
  });
});
