'use client';

import { toast } from 'sonner';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

import { resolveSameOriginPath } from '@/lib/utils';
import { useI18n } from '@/providers/i18n-provider';
import { getAccessToken } from '@/lib/auth/auth-token-storage';

export function PwaServiceWorker() {
  const router = useRouter();

  const { t } = useI18n();

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;

    navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch((error) => {
      console.error('Failed to register the Mimkat Admin service worker', error);
    });

    const handleMessage = (
      event: MessageEvent<{ url?: string; body?: string; type?: string; title?: string }>,
    ) => {
      if (event.data?.type !== 'MIMKAT_PUSH_NOTIFICATION') return;
      if (!getAccessToken()) return;
      const safePath = resolveSameOriginPath(event.data.url);
      toast(event.data.title ?? 'Mimkat Admin', {
        description: event.data.body,
        ...(safePath
          ? {
              action: {
                label: t.chat.view,
                onClick: () => router.push(safePath),
              },
            }
          : {}),
      });
    };
    navigator.serviceWorker.addEventListener('message', handleMessage);
    return () => navigator.serviceWorker.removeEventListener('message', handleMessage);
  }, [router, t.chat.view]);

  return null;
}
