import { User, CurrentUser, SuccessResponse } from '../';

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

interface LogoutAllDevicesRequest {}

interface GetProfileByIdentifierRequest {
  identifier: string;
}

// Responses
interface GetMeResponse extends SuccessResponse<CurrentUser> {}

interface UploadAvatarResponse extends SuccessResponse<null> {}

interface UpdateProfileResponse extends SuccessResponse<null> {}

interface ChangePasswordResponse extends SuccessResponse<null> {}

interface LogoutAllDevicesResponse extends SuccessResponse<null> {}

interface GetProfileByIdentifierResponse extends SuccessResponse<User> {}

export type {
  // Requests
  UploadAvatarRequest,
  UpdateProfileRequest,
  ChangePasswordRequest,
  LogoutAllDevicesRequest,
  GetProfileByIdentifierRequest,

  // Responses
  GetMeResponse,
  UploadAvatarResponse,
  UpdateProfileResponse,
  ChangePasswordResponse,
  LogoutAllDevicesResponse,
  GetProfileByIdentifierResponse,
};
