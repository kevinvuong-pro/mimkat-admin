'use client';

import {
  getSyncedPushToken,
  setSyncedPushToken,
  clearSyncedPushToken,
} from '@/lib/auth/auth-token-storage';
import { revokeFcmToken, registerFcmToken } from '@/services/notifications';
import { isPushConfigured, getExistingPushToken } from '@/lib/notifications/firebase-messaging';

const PUSH_DISABLED_KEY_PREFIX = 'gia-pha-admin-push-disabled';

let inFlightPushSync: null | { key: string; promise: Promise<unknown> } = null;

const getPushDisabledKey = (userId: string) => `${PUSH_DISABLED_KEY_PREFIX}:${userId}`;

const isPushDisabledForUser = (userId: string): boolean => {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(getPushDisabledKey(userId)) === 'true';
  } catch {
    return false;
  }
};

const setPushDisabledForUser = (userId: string, disabled: boolean): void => {
  if (typeof window === 'undefined') return;
  const key = getPushDisabledKey(userId);
  try {
    if (disabled) {
      window.localStorage.setItem(key, 'true');
    } else {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage access errors in privacy-restricted browsers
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

  inFlightPushSync = { promise, key: syncKey };
  try {
    await promise;
  } finally {
    if (inFlightPushSync?.promise === promise) inFlightPushSync = null;
  }
};

const extractSyncedTokenValue = (syncedKey: null | string): null | string => {
  if (!syncedKey) return null;
  const separatorIndex = syncedKey.indexOf(':');
  if (separatorIndex === -1) return null;
  const token = syncedKey.slice(separatorIndex + 1).trim();
  return token || null;
};

const revokeCurrentPushToken = async (): Promise<void> => {
  const token = extractSyncedTokenValue(getSyncedPushToken());
  clearSyncedPushToken();
  if (!token) return;
  try {
    await revokeFcmToken({ token });
  } catch {
    // Best-effort revocation; never block logout or password change
  }
};

const ensurePushTokenSynced = async (userId: string): Promise<boolean> => {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (!isPushConfigured() || Notification.permission !== 'granted') return false;
  if (isPushDisabledForUser(userId)) return false;

  const token = await getExistingPushToken();
  if (!token) return false;

  await syncPushTokenForUser(userId, token);
  setPushDisabledForUser(userId, false);
  return true;
};

export {
  registerWebPushToken,
  syncPushTokenForUser,
  clearSyncedPushToken,
  isPushDisabledForUser,
  setPushDisabledForUser,
  revokeCurrentPushToken,
  ensurePushTokenSynced,
  extractSyncedTokenValue,
};
