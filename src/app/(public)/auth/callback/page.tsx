'use client';

import { Loader2 } from 'lucide-react';
import { useLayoutEffect } from 'react';

import { setTokens } from '@/lib/auth/auth-token-storage';

export default function GoogleAuthCallbackPage() {
  useLayoutEffect(() => {
    const hash = window.location.hash.startsWith('#') ? window.location.hash.slice(1) : '';
    const params = new URLSearchParams(hash);
    const accessToken = params.get('accessToken');
    const refreshToken = params.get('refreshToken');

    if (window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname);
    }

    if (!accessToken || !refreshToken) {
      window.location.replace('/login?error=google_callback');
      return;
    }

    setTokens(accessToken, refreshToken, true);
    window.location.replace('/home');
  }, []);

  return (
    <div className="bg-background flex min-h-dvh items-center justify-center">
      <Loader2 className="text-muted-foreground size-6 animate-spin" />
    </div>
  );
}
