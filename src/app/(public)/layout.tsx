'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { useRouter, usePathname } from 'next/navigation';

import { resolvePostAuthDestination } from '@/lib/utils';
import { getAccessToken, getRefreshToken } from '@/lib/auth/auth-token-storage';

const GUEST_ONLY_PATHS = new Set(['/login', '/register']);

const subscribeNoop = () => () => {};
const getServerSnapshot = () => null;
const getClientAuthSnapshot = () => Boolean(getAccessToken() || getRefreshToken());

export default function PublicLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const router = useRouter();

  const pathname = usePathname();

  const hasAuthSession = useSyncExternalStore(
    subscribeNoop,
    getClientAuthSnapshot,
    getServerSnapshot,
  );

  const isGuestOnlyPath = GUEST_ONLY_PATHS.has(pathname);

  useEffect(() => {
    if (!isGuestOnlyPath || !hasAuthSession) return;
    const params = new URLSearchParams(window.location.search);
    router.replace(resolvePostAuthDestination(params.get('redirect')));
  }, [hasAuthSession, isGuestOnlyPath, router]);

  if (isGuestOnlyPath && hasAuthSession !== false) return null;

  return children;
}
