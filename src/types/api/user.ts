import { CurrentUser, SuccessResponse } from '../';

// Requests
interface UploadAvatarRequest {
  file: File;
}

interface UpdateProfileRequest {
  fullName?: string;
  username?: string;
  phoneNumber?: string;
}

interface ChangePasswordRequest {
  newPassword: string;
  currentPassword?: string;
}

// Responses
interface GetMeResponse extends SuccessResponse<CurrentUser> {}

interface UploadAvatarResponse extends SuccessResponse<null> {}

interface UpdateProfileResponse extends SuccessResponse<null> {}

interface ChangePasswordResponse extends SuccessResponse<null> {}

export type {
  // Requests
  UploadAvatarRequest,
  UpdateProfileRequest,
  ChangePasswordRequest,

  // Responses
  GetMeResponse,
  UploadAvatarResponse,
  UpdateProfileResponse,
  ChangePasswordResponse,
};
