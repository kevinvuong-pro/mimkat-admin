import { twMerge } from 'tailwind-merge';
import { clsx, type ClassValue } from 'clsx';

export const DEFAULT_AVATAR_URL = '/images/default-avatar.png';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function getNextPageParam(lastPage: {
  meta: { page: number; hasNextPage: boolean };
}): number | undefined {
  return lastPage.meta.hasNextPage ? lastPage.meta.page + 1 : undefined;
}

export function toggleListItem<T>(items: T[], item: T): T[] {
  return items.includes(item) ? items.filter((existing) => existing !== item) : [...items, item];
}

export function getUserInitials(name?: null | string, fallback?: null | string): string {
  const source = (name || fallback || '').trim();
  if (!source) return '?';
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function resolveSameOriginPath(
  rawUrl?: null | string,
  origin: string | undefined = typeof window !== 'undefined' ? window.location.origin : undefined,
): null | string {
  if (!rawUrl || !origin) return null;
  if (/[\x00-\x1f\x7f]/.test(rawUrl)) return null;
  try {
    const parsed = new URL(rawUrl, origin);
    if (parsed.origin !== origin) return null;
    const path = `${parsed.pathname}${parsed.search}${parsed.hash}`;
    return /^\/(?![\\/])/.test(path) ? path : null;
  } catch {
    return null;
  }
}

const POST_AUTH_EXCLUDED_PATHS = ['/login', '/register', '/auth/callback'];

export function resolvePostAuthDestination(
  rawUrl?: null | string,
  fallback = '/home',
  origin: string | undefined = typeof window !== 'undefined' ? window.location.origin : undefined,
): string {
  const safePath = resolveSameOriginPath(rawUrl, origin);
  if (!safePath) return fallback;
  const pathname = safePath.split(/[?#]/)[0];
  if (
    POST_AUTH_EXCLUDED_PATHS.some(
      (excluded) => pathname === excluded || pathname.startsWith(`${excluded}/`),
    )
  ) {
    return fallback;
  }
  return safePath;
}
