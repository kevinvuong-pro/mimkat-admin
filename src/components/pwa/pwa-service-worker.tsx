'use client';

import { toast } from 'sonner';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

import { getAccessToken } from '@/lib/auth/auth-token-storage';

const resolveSameOriginPath = (rawUrl?: string): string | null => {
  if (!rawUrl || typeof window === 'undefined') return null;
  try {
    const parsed = new URL(rawUrl, window.location.origin);
    if (parsed.origin !== window.location.origin) return null;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return null;
  }
};

export function PwaServiceWorker() {
  const router = useRouter();

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;

    navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch((error) => {
      console.error('Failed to register the Mimkat Admin service worker', error);
    });

    const handleMessage = (
      event: MessageEvent<{ type?: string; title?: string; body?: string; url?: string }>,
    ) => {
      if (event.data?.type === 'MIMKAT_NOTIFICATION_CLICK') {
        if (!getAccessToken()) return;
        const safePath = resolveSameOriginPath(event.data.url);
        if (safePath) router.push(safePath);
        return;
      }
      if (event.data?.type !== 'MIMKAT_PUSH_NOTIFICATION') return;
      if (!getAccessToken()) return;
      const safePath = resolveSameOriginPath(event.data.url);
      toast(event.data.title ?? 'Mimkat Admin', {
        description: event.data.body,
        ...(safePath
          ? {
              action: {
                label: 'View',
                onClick: () => router.push(safePath),
              },
            }
          : {}),
      });
    };
    navigator.serviceWorker.addEventListener('message', handleMessage);
    return () => navigator.serviceWorker.removeEventListener('message', handleMessage);
  }, [router]);

  return null;
}
