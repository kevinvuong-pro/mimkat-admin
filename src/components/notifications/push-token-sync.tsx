'use client';

import { useEffect } from 'react';

import { hasPermission } from '@/lib/auth/permissions';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';
import { syncPushTokenForUser, isPushDisabledForUser } from '@/lib/notifications/push-sync';
import { isPushConfigured, getExistingPushToken } from '@/lib/notifications/firebase-messaging';

export function PushTokenSync() {
  const currentUser = useCurrentUserStore((state) => state.currentUser);

  const userId = currentUser?.id;
  const permissions = currentUser?.permissions ?? [];
  const canManageDevices = hasPermission(permissions, 'notifications', 'manage_devices');

  useEffect(() => {
    if (!userId || !canManageDevices) return;
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (!isPushConfigured() || Notification.permission !== 'granted') return;

    try {
      if (isPushDisabledForUser(userId)) return;
    } catch {
      return;
    }

    let active = true;
    void getExistingPushToken()
      .then(async (token) => {
        if (!token || !active) return;
        await syncPushTokenForUser(userId, token);
      })
      .catch(() => {
        // Silent background sync; user can retry explicitly on /notifications
      });

    return () => {
      active = false;
    };
  }, [userId, canManageDevices]);

  return null;
}
