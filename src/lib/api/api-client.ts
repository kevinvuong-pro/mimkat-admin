import axios from 'axios';

import {
  RefreshQueue,
  getCurrentPath,
  redirectToLogin,
  isRefreshEndpoint,
} from './api-client-helpers';
import {
  setTokens,
  clearTokens,
  getAccessToken,
  getRefreshToken,
} from '../auth/auth-token-storage';
import { getDeviceHeaders } from '../device/device-info';

const API_URL = process.env.NEXT_PUBLIC_API_URL;

let isRefreshing = false;
const refreshQueue = new RefreshQueue();

const apiClient = axios.create({
  baseURL: API_URL,
  timeout: 30_000,
  headers: { 'Content-Type': 'application/json' },
});
apiClient.interceptors.request.use(async (config) => {
  const accessToken = getAccessToken();

  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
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

      if (isRefreshing) {
        originalRequest._retry = true;
        return new Promise((resolve, reject) => {
          refreshQueue.add({ resolve, reject });
        }).then(() => apiClient(originalRequest));
      }

      isRefreshing = true;
      originalRequest._retry = true;

      try {
        const refreshToken = getRefreshToken();
        if (!refreshToken) throw error;

        const refreshResponse = await axios.post(
          `${API_URL}/auth/refresh`,
          { refreshToken },
          { timeout: 15_000, headers: await getDeviceHeaders() },
        );
        const tokens = refreshResponse.data?.data;
        if (!tokens?.accessToken || !tokens?.refreshToken) {
          throw new Error('Invalid refresh token response');
        }
        setTokens(tokens.accessToken, tokens.refreshToken);

        refreshQueue.resolve();

        return apiClient(originalRequest);
      } catch (refreshError) {
        clearTokens();
        refreshQueue.reject(refreshError);
        redirectToLogin(currentPath);

        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  },
);

export { apiClient };
