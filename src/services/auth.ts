import {
  LoginRequest,
  LoginResponse,
  LogoutResponse,
  RegisterRequest,
  RegisterResponse,
  VerifyEmailRequest,
  VerifyEmailResponse,
  ResetPasswordRequest,
  ForgotPasswordRequest,
  ResetPasswordResponse,
  ForgotPasswordResponse,
  ResendVerificationRequest,
  ResendVerificationResponse,
} from '@/types';
import { apiClient } from '@/lib/api/api-client';
import { executeRequest } from '@/lib/api/error-handler';
import { revokeCurrentPushToken } from '@/lib/notifications/push-sync';
import { setTokens, clearTokens, getRefreshToken } from '@/lib/auth/auth-token-storage';

const login = async (data: LoginRequest) => {
  const result = await executeRequest<LoginResponse['data']>(() =>
    apiClient.post('/auth/login', data),
  );
  setTokens(result.accessToken, result.refreshToken, true);
  return result;
};

const logout = async () => {
  await revokeCurrentPushToken();
  const refreshToken = getRefreshToken();
  try {
    return await executeRequest<LogoutResponse['data']>(() =>
      apiClient.post('/auth/logout', refreshToken ? { refreshToken } : {}),
    );
  } finally {
    clearTokens();
  }
};

const register = (data: RegisterRequest) =>
  executeRequest<RegisterResponse['data']>(() => apiClient.post('/auth/register', data));

const verifyEmail = (data: VerifyEmailRequest) =>
  executeRequest<VerifyEmailResponse['data']>(() =>
    apiClient.post('/verification/email', { token: data.token }),
  );

const resetPassword = async (data: ResetPasswordRequest) => {
  const result = await executeRequest<ResetPasswordResponse['data']>(() =>
    apiClient.post('/verification/reset-password', data),
  );
  clearTokens();
  return result;
};

const forgotPassword = (data: ForgotPasswordRequest) =>
  executeRequest<ForgotPasswordResponse['data']>(() =>
    apiClient.post('/verification/forgot-password', data),
  );

const resendVerification = (data: ResendVerificationRequest) =>
  executeRequest<ResendVerificationResponse['data']>(() =>
    apiClient.post('/verification/resend', data),
  );

export { login, logout, register, verifyEmail, resetPassword, forgotPassword, resendVerification };
