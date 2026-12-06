import {
  CurrentUser,
  GetMeResponse,
  UploadAvatarRequest,
  UploadAvatarResponse,
  UpdateProfileRequest,
  UpdateProfileResponse,
  ChangePasswordRequest,
  ChangePasswordResponse,
} from '@/types';
import { apiClient } from '@/lib/api/api-client';
import { handleApiError } from '@/lib/api/error-handler';
import { clearTokens } from '@/lib/auth/auth-token-storage';

const getMe = async (): Promise<CurrentUser> => {
  try {
    const endpoint = '/users/me';

    const response: GetMeResponse = await apiClient.get(endpoint);

    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
};

const logoutDevice = async (sessionId: string) => {
  try {
    await apiClient.delete(`/users/sessions/${sessionId}`);
  } catch (error) {
    throw handleApiError(error);
  }
};

const uploadAvatar = async (data: UploadAvatarRequest) => {
  try {
    const formData = new FormData();
    formData.append('file', data.file);

    const response: UploadAvatarResponse = await apiClient.put('/users/me/avatar', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });

    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
};

const updateProfile = async (data: UpdateProfileRequest) => {
  try {
    const response: UpdateProfileResponse = await apiClient.put('/users/me', data);

    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
};

const changePassword = async (data: ChangePasswordRequest) => {
  try {
    const response: ChangePasswordResponse = await apiClient.put('/users/password', data);
    clearTokens();

    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
};

export { getMe, logoutDevice, uploadAvatar, updateProfile, changePassword };
