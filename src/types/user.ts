interface User {
  id: string;
  createdAt: string;
  avatar?: null | string;
  fullName?: null | string;
  username?: null | string;
}

interface UserRole {
  name: string;
  description: null | string;
}

interface CurrentUser extends User {
  email: string;
  isActive: boolean;
  roles: UserRole[];
  updatedAt: string;
  hasPassword: boolean;
  permissions: string[];
  hasGoogleAuth: boolean;
  isEmailVerified: boolean;
  phoneNumber?: null | string;
}

interface CurrentUserState {
  currentUser: undefined | CurrentUser;
}

export type { User, UserRole, CurrentUser, CurrentUserState };
