'use client';

import { setClientCookie } from '../storage/cookie.client';
import { setLocalStorageValue } from '../storage/local-storage.client';
import { PreferenceKey, PREFERENCE_PERSISTENCE } from './preferences-config';

export async function persistPreference(key: PreferenceKey, value: string) {
  const mode = PREFERENCE_PERSISTENCE[key];

  switch (mode) {
    case 'none':
      return;

    case 'client-cookie':
      setClientCookie(key, value);
      return;

    case 'localStorage':
      setLocalStorageValue(key, value);
      return;

    default:
      return;
  }
}
