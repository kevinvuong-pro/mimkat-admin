'use client';

import { toast } from 'sonner';
import { WifiOff } from 'lucide-react';
import { useRef, useEffect, useSyncExternalStore } from 'react';

import { useI18n } from '@/providers/i18n-provider';

function subscribeOnline(callback: () => void) {
  window.addEventListener('online', callback);
  window.addEventListener('offline', callback);
  return () => {
    window.removeEventListener('online', callback);
    window.removeEventListener('offline', callback);
  };
}

function getOnlineSnapshot() {
  return navigator.onLine;
}

export function NetworkStatusBanner() {
  const { t } = useI18n();

  const isOnline = useSyncExternalStore(subscribeOnline, getOnlineSnapshot, () => true);

  const wasOfflineRef = useRef(false);

  useEffect(() => {
    if (!isOnline) {
      wasOfflineRef.current = true;
    } else if (wasOfflineRef.current) {
      wasOfflineRef.current = false;
      toast.success(t.shell.onlineRestored);
    }
  }, [isOnline, t.shell.onlineRestored]);

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="bg-warning/15 text-warning-foreground dark:text-warning border-warning/30 flex items-center justify-center gap-2 border-b px-3 py-2 text-xs font-medium sm:text-sm"
    >
      <WifiOff className="size-4 shrink-0" />
      <span>
        {t.shell.offlineTitle} — {t.shell.offlineDescription}
      </span>
    </div>
  );
}
