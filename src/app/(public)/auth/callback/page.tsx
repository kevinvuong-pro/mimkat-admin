'use client';

import { Loader2 } from 'lucide-react';
import { useLayoutEffect } from 'react';

import { resolvePostAuthDestination } from '@/lib/utils';
import { setTokens } from '@/lib/auth/auth-token-storage';
import { OAUTH_REDIRECT_STORAGE_KEY } from '../../_components/social-auth/google-button';

export default function GoogleAuthCallbackPage() {
  useLayoutEffect(() => {
    const hash = window.location.hash.startsWith('#') ? window.location.hash.slice(1) : '';
    const params = new URLSearchParams(hash);
    const oauthError = params.get('error');
    const accessToken = params.get('accessToken');
    const refreshToken = params.get('refreshToken');

    if (window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname);
    }

    let destination = '/home';
    try {
      destination = resolvePostAuthDestination(
        window.sessionStorage.getItem(OAUTH_REDIRECT_STORAGE_KEY),
      );
      window.sessionStorage.removeItem(OAUTH_REDIRECT_STORAGE_KEY);
    } catch {
      // Ignore sessionStorage errors
    }

    if (oauthError || !accessToken || !refreshToken) {
      const loginParams = new URLSearchParams({ error: 'google_callback' });
      if (destination !== '/home') {
        loginParams.set('redirect', destination);
      }
      window.location.replace(`/login?${loginParams.toString()}`);
      return;
    }

    setTokens(accessToken, refreshToken, true);
    window.location.replace(destination);
  }, []);

  return (
    <div className="bg-background flex min-h-dvh items-center justify-center">
      <Loader2 className="text-muted-foreground size-6 animate-spin" />
    </div>
  );
}
