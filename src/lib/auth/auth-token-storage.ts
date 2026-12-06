const ACCESS_TOKEN_KEY = 'accessToken';
const REFRESH_TOKEN_KEY = 'refreshToken';
const SYNCED_PUSH_TOKEN_KEY = 'mimkat-admin-synced-push-token';
const SESSION_LOCATION_CAPTURED_KEY = 'sessionLocationCaptured';

const setTokens = (accessToken: string, refreshToken: string, isNewSession = false) => {
  if (isNewSession) {
    window.sessionStorage.removeItem(SYNCED_PUSH_TOKEN_KEY);
    window.sessionStorage.removeItem(SESSION_LOCATION_CAPTURED_KEY);
  }
  window.localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
  window.localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
};

const clearTokens = () => {
  window.localStorage.removeItem(ACCESS_TOKEN_KEY);
  window.localStorage.removeItem(REFRESH_TOKEN_KEY);

  window.sessionStorage.removeItem(SYNCED_PUSH_TOKEN_KEY);
  window.sessionStorage.removeItem(SESSION_LOCATION_CAPTURED_KEY);
};

const getAccessToken = () =>
  typeof window === 'undefined' ? null : window.localStorage.getItem(ACCESS_TOKEN_KEY);

const getRefreshToken = () =>
  typeof window === 'undefined' ? null : window.localStorage.getItem(REFRESH_TOKEN_KEY);

const hasCapturedSessionLocation = () =>
  typeof window !== 'undefined' &&
  window.sessionStorage.getItem(SESSION_LOCATION_CAPTURED_KEY) === '1';

const markSessionLocationCaptured = () => {
  window.sessionStorage.setItem(SESSION_LOCATION_CAPTURED_KEY, '1');
};

const getSyncedPushToken = () =>
  typeof window === 'undefined' ? null : window.sessionStorage.getItem(SYNCED_PUSH_TOKEN_KEY);

const setSyncedPushToken = (token: string) => {
  window.sessionStorage.setItem(SYNCED_PUSH_TOKEN_KEY, token);
};

const clearSyncedPushToken = () => {
  window.sessionStorage.removeItem(SYNCED_PUSH_TOKEN_KEY);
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
