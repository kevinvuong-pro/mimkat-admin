import { it, vi, expect, describe, beforeEach } from 'vitest';

import { ensurePushTokenSynced, extractSyncedTokenValue } from './push-sync';
const mockGetExistingPushToken = vi.fn<() => Promise<null | string>>();
const mockIsPushConfigured = vi.fn<() => boolean>();
const mockRegisterFcmToken = vi.fn<() => Promise<void>>();

vi.mock('@/lib/notifications/firebase-messaging', () => ({
  isPushConfigured: () => mockIsPushConfigured(),
  getExistingPushToken: () => mockGetExistingPushToken(),
}));

vi.mock('@/services/notifications', () => ({
  revokeFcmToken: vi.fn(),
  registerFcmToken: () => mockRegisterFcmToken(),
}));

describe('extractSyncedTokenValue', () => {
  it('extracts the FCM token after the userId prefix', () => {
    expect(extractSyncedTokenValue('user-123:fcm:token:value')).toBe('fcm:token:value');
  });

  it('returns null for missing or malformed synced keys', () => {
    expect(extractSyncedTokenValue(null)).toBeNull();
    expect(extractSyncedTokenValue('')).toBeNull();
    expect(extractSyncedTokenValue('no-colon')).toBeNull();
    expect(extractSyncedTokenValue('user-123:   ')).toBeNull();
  });
});

describe('ensurePushTokenSynced', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockIsPushConfigured.mockReturnValue(true);
    mockGetExistingPushToken.mockResolvedValue('fcm-token-1');
    mockRegisterFcmToken.mockResolvedValue();
  });

  it('returns false without requesting token when push is not configured', async () => {
    mockIsPushConfigured.mockReturnValue(false);
    vi.stubGlobal('window', {
      localStorage: { getItem: () => null },
      Notification: { permission: 'granted' },
    });
    vi.stubGlobal('Notification', { permission: 'granted' });

    await expect(ensurePushTokenSynced('user-1')).resolves.toBe(false);
    expect(mockGetExistingPushToken).not.toHaveBeenCalled();

    vi.unstubAllGlobals();
  });

  it('syncs existing token when push is configured and permission is granted', async () => {
    const store = new Map<string, string>();
    vi.stubGlobal('window', {
      Notification: { permission: 'granted' },
      localStorage: {
        removeItem: (k: string) => store.delete(k),
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
      },
    });
    vi.stubGlobal('navigator', { userAgent: 'vitest-agent' });
    vi.stubGlobal('Notification', { permission: 'granted' });

    await expect(ensurePushTokenSynced('user-1')).resolves.toBe(true);
    expect(mockRegisterFcmToken).toHaveBeenCalledTimes(1);

    vi.unstubAllGlobals();
  });

  it('does not throw when localStorage throws in privacy-restricted browsers', async () => {
    vi.stubGlobal('window', {
      Notification: { permission: 'granted' },
      localStorage: {
        getItem: () => {
          throw new Error('SecurityError');
        },
        setItem: () => {
          throw new Error('SecurityError');
        },
        removeItem: () => {
          throw new Error('SecurityError');
        },
      },
    });
    vi.stubGlobal('navigator', { userAgent: 'vitest-agent' });
    vi.stubGlobal('Notification', { permission: 'granted' });

    await expect(ensurePushTokenSynced('user-1')).resolves.toBe(true);

    vi.unstubAllGlobals();
  });
});
