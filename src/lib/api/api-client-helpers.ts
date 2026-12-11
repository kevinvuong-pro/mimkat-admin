import axios from 'axios';

type FailedRequest = {
  reject: (reason?: unknown) => void;
  resolve: (value?: unknown) => void;
};

class MissingRefreshTokenError extends Error {
  constructor() {
    super('Refresh token not available');
    this.name = 'MissingRefreshTokenError';
  }
}

class RefreshQueue {
  private queue: FailedRequest[] = [];

  add(request: FailedRequest): void {
    this.queue.push(request);
  }

  resolve(): void {
    this.flush(false);
  }

  reject(error: unknown): void {
    this.flush(true, error);
  }

  private flush(shouldReject: boolean, error?: unknown): void {
    const requests = this.queue;
    this.queue = [];

    requests.forEach(({ reject, resolve }) => {
      if (shouldReject) reject(error);
      else resolve();
    });
  }
}

const REFRESH_LOCK_NAME = 'mimkat-auth-refresh';

const withRefreshLock = async <T>(task: () => Promise<T>): Promise<T> => {
  if (typeof navigator !== 'undefined' && typeof navigator.locks?.request === 'function') {
    return navigator.locks.request(REFRESH_LOCK_NAME, task);
  }
  return task();
};

const extractBearerToken = (headers: unknown): null | string => {
  if (!headers || typeof headers !== 'object') return null;

  let rawAuth: unknown;
  if ('get' in headers && typeof (headers as { get?: unknown }).get === 'function') {
    rawAuth = (headers as { get: (name: string) => unknown }).get('Authorization');
  } else {
    const record = headers as Record<string, unknown>;
    rawAuth = record.Authorization ?? record.authorization;
  }

  if (typeof rawAuth !== 'string') return null;
  const match = rawAuth.match(/^Bearer\s+(.+)$/i);
  return match?.[1]?.trim() || null;
};

const isTerminalRefreshError = (error: unknown): boolean => {
  if (error instanceof MissingRefreshTokenError) return true;
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    return status === 400 || status === 401 || status === 403;
  }
  return false;
};

const isRefreshEndpoint = (url?: string): boolean =>
  ['/auth/login', '/auth/refresh'].some((path) => url?.includes(path));

const getCurrentPath = (): string =>
  typeof window !== 'undefined' ? `${window.location.pathname}${window.location.search}` : '/';

const redirectToLogin = (currentPath: string): void => {
  if (typeof window !== 'undefined') {
    if (window.location.pathname === '/login') return;
    window.location.href = `/login?redirect=${encodeURIComponent(currentPath)}`;
  }
};

export {
  RefreshQueue,
  getCurrentPath,
  redirectToLogin,
  withRefreshLock,
  isRefreshEndpoint,
  extractBearerToken,
  isTerminalRefreshError,
  MissingRefreshTokenError,
};
