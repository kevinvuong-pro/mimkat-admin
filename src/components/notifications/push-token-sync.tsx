'use client';

import { useEffect } from 'react';

import { hasPermission } from '@/lib/auth/permissions';
import { ensurePushTokenSynced } from '@/lib/notifications/push-sync';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';

export function PushTokenSync() {
  const currentUser = useCurrentUserStore((state) => state.currentUser);

  const userId = currentUser?.id;
  const permissions = currentUser?.permissions ?? [];
  const canManageDevices = hasPermission(permissions, 'notifications', 'manage_devices');

  useEffect(() => {
    if (!userId || !canManageDevices) return;

    let active = true;
    void ensurePushTokenSynced(userId).catch(() => {
      if (!active) return;
      // Silent background sync; user can retry explicitly on /notifications
    });

    return () => {
      active = false;
    };
  }, [userId, canManageDevices]);

  return null;
}
