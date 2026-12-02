interface UserRole {
  name: string;
  description: null | string;
}

interface CurrentUser {
  id: string;
  email: string;
  avatar?: string;
  createdAt: string;
  fullName?: string;
  isActive: boolean;
  updatedAt: string;
  roles: UserRole[];
  username?: string;
  hasPassword: boolean;
  phoneNumber?: string;
  permissions: string[];
  hasGoogleAuth: boolean;
  isEmailVerified: boolean;
}

interface CurrentUserState {
  currentUser: undefined | CurrentUser;
}

export type { UserRole, CurrentUser, CurrentUserState };
