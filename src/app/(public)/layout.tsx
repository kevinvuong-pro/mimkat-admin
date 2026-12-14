'use client';

import { useState, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';

import { resolvePostAuthDestination } from '@/lib/utils';
import { getAccessToken } from '@/lib/auth/auth-token-storage';

const GUEST_ONLY_PATHS = new Set(['/login', '/register']);

export default function PublicLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const router = useRouter();

  const pathname = usePathname();

  const [checkedGuestPath, setCheckedGuestPath] = useState<null | string>(null);

  const isGuestOnlyPath = GUEST_ONLY_PATHS.has(pathname);

  useEffect(() => {
    if (!isGuestOnlyPath) return;

    if (getAccessToken()) {
      const params = new URLSearchParams(window.location.search);
      router.replace(resolvePostAuthDestination(params.get('redirect')));
      return;
    }

    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCheckedGuestPath(pathname);
  }, [isGuestOnlyPath, pathname, router]);

  if (isGuestOnlyPath && checkedGuestPath !== pathname) return null;

  return children;
}
