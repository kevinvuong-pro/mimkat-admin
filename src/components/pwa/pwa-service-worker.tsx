'use client';

import { toast } from 'sonner';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';

import { resolveSameOriginPath } from '@/lib/utils';
import { useI18n } from '@/providers/i18n-provider';
import { getAccessToken } from '@/lib/auth/auth-token-storage';

export function PwaServiceWorker() {
  const router = useRouter();

  const queryClient = useQueryClient();

  const { t } = useI18n();

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;

    navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch((error) => {
      console.error('Failed to register the Gia Pha Admin service worker', error);
    });

    const handleMessage = (
      event: MessageEvent<{
        url?: string;
        body?: string;
        type?: string;
        title?: string;
        notificationId?: null | string;
      }>,
    ) => {
      if (event.data?.type !== 'GIAPHA_PUSH_NOTIFICATION') return;
      if (!getAccessToken()) return;
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      const safePath = resolveSameOriginPath(event.data.url);
      const toastId = event.data.notificationId
        ? `notification-${event.data.notificationId}`
        : undefined;
      toast(event.data.title ?? t.notifications.title, {
        id: toastId,
        description: event.data.body,
        ...(safePath
          ? {
              action: {
                label: t.chat.view,
                onClick: () => {
                  if (toastId) toast.dismiss(toastId);
                  router.push(safePath);
                },
              },
            }
          : {}),
      });
    };
    navigator.serviceWorker.addEventListener('message', handleMessage);
    return () => navigator.serviceWorker.removeEventListener('message', handleMessage);
  }, [queryClient, router, t.chat.view, t.notifications.title]);
  useEffect(() => {
    const isPwaOrTouch =
      document.documentElement.getAttribute('data-pwa') === 'true' ||
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(pointer: coarse)').matches;

    if (!isPwaOrTouch) return;

    const shouldDismiss = (el: null | EventTarget): el is HTMLInputElement =>
      el instanceof HTMLInputElement && el.dataset.keepKeyboard !== 'true';

    const handleSubmit = () => {
      if (shouldDismiss(document.activeElement)) {
        document.activeElement.blur();
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' || event.isComposing || event.keyCode === 229) return;
      if (!shouldDismiss(event.target)) return;
      if (!event.target.form) {
        event.target.blur();
      }
    };

    document.addEventListener('submit', handleSubmit, true);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('submit', handleSubmit, true);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  return null;
}
