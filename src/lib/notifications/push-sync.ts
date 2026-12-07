'use client';

import {
  getSyncedPushToken,
  setSyncedPushToken,
  clearSyncedPushToken,
} from '@/lib/auth/auth-token-storage';
import { registerFcmToken } from '@/services/notifications';

const PUSH_DISABLED_KEY_PREFIX = 'mimkat-admin-push-disabled';

let inFlightPushSync: { key: string; promise: Promise<unknown> } | null = null;

const getPushDisabledKey = (userId: string) => `${PUSH_DISABLED_KEY_PREFIX}:${userId}`;

const isPushDisabledForUser = (userId: string): boolean => {
  if (typeof window === 'undefined') return false;
  return window.localStorage.getItem(getPushDisabledKey(userId)) === 'true';
};

const setPushDisabledForUser = (userId: string, disabled: boolean): void => {
  if (typeof window === 'undefined') return;
  const key = getPushDisabledKey(userId);
  if (disabled) {
    window.localStorage.setItem(key, 'true');
  } else {
    window.localStorage.removeItem(key);
  }
};

const buildSyncedPushKey = (userId: string, token: string) => `${userId}:${token}`;

const registerWebPushToken = async (userId: string, token: string): Promise<void> => {
  await registerFcmToken({
    token,
    platform: 'WEB',
    deviceType: 'web',
    deviceName: navigator.userAgent.slice(0, 100),
    userAgent: navigator.userAgent.slice(0, 1024),
  });
  setSyncedPushToken(buildSyncedPushKey(userId, token));
};

const syncPushTokenForUser = async (userId: string, token: string): Promise<void> => {
  const syncKey = buildSyncedPushKey(userId, token);
  if (getSyncedPushToken() === syncKey) return;

  if (inFlightPushSync?.key === syncKey) {
    await inFlightPushSync.promise;
    return;
  }

  const promise = registerWebPushToken(userId, token);

  inFlightPushSync = { key: syncKey, promise };
  try {
    await promise;
  } finally {
    if (inFlightPushSync?.promise === promise) inFlightPushSync = null;
  }
};

export {
  setSyncedPushToken,
  buildSyncedPushKey,
  registerWebPushToken,
  syncPushTokenForUser,
  clearSyncedPushToken,
  isPushDisabledForUser,
  setPushDisabledForUser,
};
