import {
  CurrentUser,
  GetMeResponse,
  UploadAvatarRequest,
  UpdateProfileRequest,
  UploadAvatarResponse,
  ChangePasswordRequest,
  UpdateProfileResponse,
  ChangePasswordResponse,
  GetProfileByIdentifierRequest,
  GetProfileByIdentifierResponse,
} from '@/types';
import { apiClient } from '@/lib/api/api-client';
import { executeRequest } from '@/lib/api/error-handler';
import { clearTokens } from '@/lib/auth/auth-token-storage';
import { revokeCurrentPushToken } from '@/lib/notifications/push-sync';

const getMe = (): Promise<CurrentUser> =>
  executeRequest<GetMeResponse['data']>(() => apiClient.get('/users/me'));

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
  await revokeCurrentPushToken();
  const result = await executeRequest<ChangePasswordResponse['data']>(() =>
    apiClient.put('/users/password', data),
  );
  clearTokens();
  return result;
};

const getProfileByIdentifier = (data: GetProfileByIdentifierRequest) =>
  executeRequest<GetProfileByIdentifierResponse['data']>(() =>
    apiClient.get(`/users/${encodeURIComponent(data.identifier)}`),
  );

export { getMe, uploadAvatar, updateProfile, changePassword, getProfileByIdentifier };
