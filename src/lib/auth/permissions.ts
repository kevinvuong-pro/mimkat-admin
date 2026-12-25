export const SYSTEM_ADMIN_ROLE_NAME = 'system-admin';

export const hasSystemAdminRole = (roles?: null | ReadonlyArray<{ name: string }>): boolean =>
  Boolean(roles?.some((role) => role.name === SYSTEM_ADMIN_ROLE_NAME));

export const hasPermission = (permissions: string[], resource: string, action: string): boolean =>
  permissions.includes(`${resource}/*`) ||
  permissions.includes(`*/${action}`) ||
  permissions.includes(`${resource}/${action}`);

export const canViewAccessControl = (permissions: string[]): boolean =>
  hasPermission(permissions, 'roles', 'read') ||
  hasPermission(permissions, 'permissions', 'read') ||
  (hasPermission(permissions, 'users', 'read') &&
    hasPermission(permissions, 'users', 'assign_roles'));
