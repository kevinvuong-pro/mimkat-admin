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

export function getUserInitials(name?: string | null, fallback?: string | null): string {
  const source = (name || fallback || '').trim();
  if (!source) return '?';
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}
