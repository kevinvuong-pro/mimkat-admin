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

const STORAGE_LOCK_POLL_MS = 50;
const STORAGE_LOCK_TTL_MS = 20_000;
const STORAGE_LOCK_WAIT_TIMEOUT_MS = 20_000;
const REFRESH_LOCK_NAME = 'gia-pha-auth-refresh';
const STORAGE_LOCK_KEY = 'gia-pha-auth-refresh-lock';

type StorageLockRecord = {
  owner: string;
  expiresAt: number;
};

const parseStorageLock = (raw: null | string): null | StorageLockRecord => {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<StorageLockRecord>;
    if (typeof parsed.owner === 'string' && typeof parsed.expiresAt === 'number') {
      return { owner: parsed.owner, expiresAt: parsed.expiresAt };
    }
    return null;
  } catch {
    return null;
  }
};

const waitForStorageLockChange = (delayMs: number): Promise<void> =>
  new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      window.removeEventListener('storage', onStorage);
      resolve();
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_LOCK_KEY) finish();
    };
    const timer = setTimeout(finish, delayMs);
    window.addEventListener('storage', onStorage);
  });

const withLocalStorageLock = async <T>(task: () => Promise<T>): Promise<T> => {
  if (typeof window === 'undefined') return task();

  let storage: Storage;
  try {
    storage = window.localStorage;
  } catch {
    return task();
  }

  const owner = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const tryAcquire = (): boolean => {
    try {
      const now = Date.now();
      const existing = parseStorageLock(storage.getItem(STORAGE_LOCK_KEY));
      if (existing && existing.expiresAt > now) return false;

      storage.setItem(
        STORAGE_LOCK_KEY,
        JSON.stringify({ owner, expiresAt: now + STORAGE_LOCK_TTL_MS }),
      );
      const confirmed = parseStorageLock(storage.getItem(STORAGE_LOCK_KEY));
      return confirmed?.owner === owner;
    } catch {
      return true;
    }
  };

  let acquired = tryAcquire();
  const deadline = Date.now() + STORAGE_LOCK_WAIT_TIMEOUT_MS;
  while (!acquired && Date.now() < deadline) {
    const jitterMs = Math.floor(Math.random() * 25);
    await waitForStorageLockChange(STORAGE_LOCK_POLL_MS + jitterMs);
    acquired = tryAcquire();
  }

  if (!acquired) {
    throw new Error('Timed out waiting for auth refresh lock');
  }

  try {
    return await task();
  } finally {
    try {
      const current = parseStorageLock(storage.getItem(STORAGE_LOCK_KEY));
      if (current?.owner === owner) storage.removeItem(STORAGE_LOCK_KEY);
    } catch {
      // Ignore storage cleanup errors in privacy-restricted browsers
    }
  }
};

const withRefreshLock = async <T>(task: () => Promise<T>): Promise<T> => {
  if (typeof navigator !== 'undefined' && typeof navigator.locks?.request === 'function') {
    return navigator.locks.request(REFRESH_LOCK_NAME, task);
  }
  return withLocalStorageLock(task);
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

const PUBLIC_AUTH_PATHS = [
  '/auth/login',
  '/auth/refresh',
  '/auth/register',
  '/verification/',
  '/health',
];
const SKIP_REFRESH_PATHS = [...PUBLIC_AUTH_PATHS, '/auth/logout'];

const isPublicAuthEndpoint = (url?: string): boolean =>
  PUBLIC_AUTH_PATHS.some((path) => url?.includes(path));

const isRefreshEndpoint = (url?: string): boolean =>
  SKIP_REFRESH_PATHS.some((path) => url?.includes(path));

const getCurrentPath = (): string =>
  typeof window !== 'undefined' ? `${window.location.pathname}${window.location.search}` : '/';

const buildLoginRedirectPath = (currentPath: string): string => {
  if (!currentPath || currentPath === '/login' || currentPath.startsWith('/login?')) {
    return '/login';
  }
  return `/login?redirect=${encodeURIComponent(currentPath)}`;
};

const redirectToLogin = (currentPath: string): void => {
  if (typeof window !== 'undefined') {
    if (window.location.pathname === '/login') return;
    window.location.href = buildLoginRedirectPath(currentPath);
  }
};

export {
  RefreshQueue,
  getCurrentPath,
  redirectToLogin,
  withRefreshLock,
  isRefreshEndpoint,
  extractBearerToken,
  isPublicAuthEndpoint,
  isTerminalRefreshError,
  buildLoginRedirectPath,
  MissingRefreshTokenError,
};
