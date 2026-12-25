export interface RbacPermission {
  id: string;
  action: string;
  resource: string;
  description: null | string;
}

export interface RbacRole {
  id: string;
  name: string;
  isSystem: boolean;
  _count: { users: number };
  description: null | string;
  permissions: { permission: RbacPermission }[];
}

export interface RbacUser {
  id: string;
  email: string;
  isActive?: boolean;
  avatar: null | string;
  fullName: null | string;
  hasPersonLink?: boolean;
  username: null | string;
  roles: { role: Pick<RbacRole, 'id' | 'name' | 'isSystem'> }[];
}
