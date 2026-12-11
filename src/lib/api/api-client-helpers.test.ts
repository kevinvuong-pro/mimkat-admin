import { AxiosError, AxiosHeaders } from 'axios';
import { it, vi, expect, describe } from 'vitest';

import {
  RefreshQueue,
  getCurrentPath,
  redirectToLogin,
  withRefreshLock,
  isRefreshEndpoint,
  extractBearerToken,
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

  it('identifies only login and refresh endpoints', () => {
    expect(isRefreshEndpoint('/auth/login')).toBe(true);
    expect(isRefreshEndpoint('/auth/refresh')).toBe(true);
    expect(isRefreshEndpoint('/users/me')).toBe(false);
    expect(isRefreshEndpoint()).toBe(false);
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

  it('does not redirect during server-side execution', () => {
    expect(() => redirectToLogin('/sessions')).not.toThrow();
  });

  it('returns the server fallback path', () => {
    expect(getCurrentPath()).toBe('/');
  });
});
