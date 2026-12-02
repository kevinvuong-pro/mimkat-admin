const ACCESS_TOKEN_KEY = 'accessToken';
const REFRESH_TOKEN_KEY = 'refreshToken';
const SESSION_LOCATION_CAPTURED_KEY = 'sessionLocationCaptured';

const setTokens = (accessToken: string, refreshToken: string, isNewSession = false) => {
  if (isNewSession) window.sessionStorage.removeItem(SESSION_LOCATION_CAPTURED_KEY);
  window.localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
  window.localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
};

const clearTokens = () => {
  window.localStorage.removeItem(ACCESS_TOKEN_KEY);
  window.localStorage.removeItem(REFRESH_TOKEN_KEY);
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

export {
  setTokens,
  clearTokens,
  getAccessToken,
  getRefreshToken,
  hasCapturedSessionLocation,
  markSessionLocationCaptured,
};
