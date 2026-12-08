'use client';

import { useState, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';

import { getAccessToken } from '@/lib/auth/auth-token-storage';

const GUEST_ONLY_PATHS = new Set(['/login', '/register']);

export default function PublicLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const router = useRouter();

  const pathname = usePathname();

  const [isCheckingAuth, setIsCheckingAuth] = useState(true);

  useEffect(() => {
    if (GUEST_ONLY_PATHS.has(pathname) && getAccessToken()) {
      router.replace('/');
      return;
    }

    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsCheckingAuth(false); // Auth is stored in browser-only storage, so this effect completes client initialization.
  }, [pathname, router]);

  if (isCheckingAuth) return null;

  return children;
}
