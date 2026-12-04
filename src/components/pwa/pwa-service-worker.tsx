'use client';

import { toast } from 'sonner';
import { useEffect } from 'react';

export function PwaServiceWorker() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;

    navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch((error) => {
      console.error('Failed to register the Mimkat Admin service worker', error);
    });

    const handleMessage = (
      event: MessageEvent<{ type?: string; title?: string; body?: string }>,
    ) => {
      if (event.data?.type !== 'MIMKAT_PUSH_NOTIFICATION') return;
      toast(event.data.title ?? 'Mimkat Admin', { description: event.data.body });
    };
    navigator.serviceWorker.addEventListener('message', handleMessage);
    return () => navigator.serviceWorker.removeEventListener('message', handleMessage);
  }, []);

  return null;
}
