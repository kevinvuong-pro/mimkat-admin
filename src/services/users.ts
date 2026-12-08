import {
  CurrentUser,
  GetMeResponse,
  UploadAvatarRequest,
  UpdateProfileRequest,
  UploadAvatarResponse,
  ChangePasswordRequest,
  UpdateProfileResponse,
  ChangePasswordResponse,
  LogoutAllDevicesRequest,
  LogoutAllDevicesResponse,
  GetProfileByIdentifierRequest,
  GetProfileByIdentifierResponse,
} from '@/types';
import { apiClient } from '@/lib/api/api-client';
import { clearTokens } from '@/lib/auth/auth-token-storage';
import { executeRequest, handleApiError } from '@/lib/api/error-handler';

const getMe = (): Promise<CurrentUser> =>
  executeRequest<GetMeResponse['data']>(() => apiClient.get('/users/me'));

const logoutDevice = async (sessionId: string) => {
  try {
    await apiClient.delete(`/users/sessions/${sessionId}`);
  } catch (error) {
    throw handleApiError(error);
  }
};

const uploadAvatar = (data: UploadAvatarRequest) => {
  const formData = new FormData();
  formData.append('file', data.file);
  return executeRequest<UploadAvatarResponse['data']>(() =>
    apiClient.put('/users/me/avatar', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  );
};

const updateProfile = (data: UpdateProfileRequest) =>
  executeRequest<UpdateProfileResponse['data']>(() => apiClient.put('/users/me', data));

const changePassword = async (data: ChangePasswordRequest) => {
  const result = await executeRequest<ChangePasswordResponse['data']>(() =>
    apiClient.put('/users/password', data),
  );
  clearTokens();
  return result;
};

const logoutAllDevices = async (_data?: LogoutAllDevicesRequest) => {
  const result = await executeRequest<LogoutAllDevicesResponse['data']>(() =>
    apiClient.delete('/users/sessions'),
  );
  clearTokens();
  return result;
};

const getProfileByIdentifier = (data: GetProfileByIdentifierRequest) =>
  executeRequest<GetProfileByIdentifierResponse['data']>(() =>
    apiClient.get(`/users/${data.identifier}`),
  );

export {
  getMe,
  logoutDevice,
  uploadAvatar,
  updateProfile,
  changePassword,
  logoutAllDevices,
  getProfileByIdentifier,
};
