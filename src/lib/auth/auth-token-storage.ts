const ACCESS_TOKEN_KEY = 'accessToken';
const REFRESH_TOKEN_KEY = 'refreshToken';
const SYNCED_PUSH_TOKEN_KEY = 'gia-pha-admin-synced-push-token';
const SESSION_LOCATION_CAPTURED_KEY = 'sessionLocationCaptured';

const safeGetItem = (key: string): null | string => {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};

const safeSetItem = (key: string, value: string): void => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage access errors in privacy-restricted browsers
  }
};

const safeRemoveItem = (key: string): void => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage access errors in privacy-restricted browsers
  }
};

const setTokens = (accessToken: string, refreshToken: string, isNewSession = false) => {
  if (isNewSession) {
    safeRemoveItem(SYNCED_PUSH_TOKEN_KEY);
    safeRemoveItem(SESSION_LOCATION_CAPTURED_KEY);
  }
  safeSetItem(ACCESS_TOKEN_KEY, accessToken);
  safeSetItem(REFRESH_TOKEN_KEY, refreshToken);
};

const clearTokens = () => {
  safeRemoveItem(ACCESS_TOKEN_KEY);
  safeRemoveItem(REFRESH_TOKEN_KEY);

  safeRemoveItem(SYNCED_PUSH_TOKEN_KEY);
  safeRemoveItem(SESSION_LOCATION_CAPTURED_KEY);
};

const getAccessToken = () => safeGetItem(ACCESS_TOKEN_KEY);

const getRefreshToken = () => safeGetItem(REFRESH_TOKEN_KEY);

const hasCapturedSessionLocation = () => safeGetItem(SESSION_LOCATION_CAPTURED_KEY) === '1';

const markSessionLocationCaptured = () => {
  safeSetItem(SESSION_LOCATION_CAPTURED_KEY, '1');
};

const getSyncedPushToken = () => safeGetItem(SYNCED_PUSH_TOKEN_KEY);

const setSyncedPushToken = (value: string) => {
  safeSetItem(SYNCED_PUSH_TOKEN_KEY, value);
};

const clearSyncedPushToken = () => {
  safeRemoveItem(SYNCED_PUSH_TOKEN_KEY);
};

export {
  setTokens,
  clearTokens,
  getAccessToken,
  getRefreshToken,
  getSyncedPushToken,
  setSyncedPushToken,
  clearSyncedPushToken,
  hasCapturedSessionLocation,
  markSessionLocationCaptured,
};
