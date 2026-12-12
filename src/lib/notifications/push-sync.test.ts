import { it, expect, describe } from 'vitest';

import { extractSyncedTokenValue } from './push-sync';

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
