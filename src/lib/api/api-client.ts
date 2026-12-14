import axios from 'axios';

import {
  RefreshQueue,
  getCurrentPath,
  redirectToLogin,
  withRefreshLock,
  isRefreshEndpoint,
  extractBearerToken,
  isPublicAuthEndpoint,
  isTerminalRefreshError,
  MissingRefreshTokenError,
} from './api-client-helpers';
import {
  setTokens,
  clearTokens,
  getAccessToken,
  getRefreshToken,
} from '../auth/auth-token-storage';
import { getDeviceHeaders } from '../device/device-info';

export const getNormalizedApiUrl = (): string | undefined => {
  const url = process.env.NEXT_PUBLIC_API_URL?.trim();
  return url ? url.replace(/\/+$/, '') : undefined;
};

export const getApiUrl = (): string => {
  const url = getNormalizedApiUrl();
  if (!url) {
    throw new Error('NEXT_PUBLIC_API_URL is not configured');
  }
  return url;
};

let isRefreshing = false;
const refreshQueue = new RefreshQueue();

const apiClient = axios.create({
  timeout: 30_000,
  baseURL: getNormalizedApiUrl(),
  headers: { 'Content-Type': 'application/json' },
});
apiClient.interceptors.request.use(async (config) => {
  const accessToken = isPublicAuthEndpoint(config.url) ? null : getAccessToken();

  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  } else if (config.headers && 'Authorization' in config.headers) {
    delete config.headers.Authorization;
  }
  Object.assign(config.headers, await getDeviceHeaders());

  return config;
});
apiClient.interceptors.response.use(
  (response) => response.data,
  async (error) => {
    const originalRequest = error.config;
    const currentPath = getCurrentPath();

    if (originalRequest && !originalRequest._retry && error.response?.status === 401) {
      if (isRefreshEndpoint(originalRequest.url)) {
        return Promise.reject(error);
      }

      const failedAccessToken = extractBearerToken(originalRequest.headers);
      const currentAccessToken = getAccessToken();

      // Another tab or an earlier refresh already updated the access token; retry directly
      if (currentAccessToken && failedAccessToken && currentAccessToken !== failedAccessToken) {
        originalRequest._retry = true;
        return apiClient(originalRequest);
      }

      if (isRefreshing) {
        originalRequest._retry = true;
        return new Promise((resolve, reject) => {
          refreshQueue.add({ reject, resolve });
        }).then(() => apiClient(originalRequest));
      }

      isRefreshing = true;
      originalRequest._retry = true;

      try {
        await withRefreshLock(async () => {
          // Re-check inside the cross-tab lock in case another tab refreshed while we waited
          const latestAccessToken = getAccessToken();
          if (latestAccessToken && failedAccessToken && latestAccessToken !== failedAccessToken) {
            return;
          }

          const refreshToken = getRefreshToken();
          if (!refreshToken) throw new MissingRefreshTokenError();

          const refreshResponse = await axios.post(
            `${getApiUrl()}/auth/refresh`,
            { refreshToken },
            { timeout: 15_000, headers: await getDeviceHeaders() },
          );
          const tokens = refreshResponse.data?.data;
          if (!tokens?.accessToken || !tokens?.refreshToken) {
            throw new Error('Invalid refresh token response');
          }
          setTokens(tokens.accessToken, tokens.refreshToken);
        });

        refreshQueue.resolve();

        return apiClient(originalRequest);
      } catch (refreshError) {
        refreshQueue.reject(refreshError);

        if (isTerminalRefreshError(refreshError)) {
          clearTokens();
          redirectToLogin(currentPath);
        }

        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  },
);

export { apiClient };
