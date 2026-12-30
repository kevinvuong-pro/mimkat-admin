export const hasPermission = (permissions: string[], resource: string, action: string): boolean =>
  permissions.includes('*/*') ||
  permissions.includes(`${resource}/*`) ||
  permissions.includes(`*/${action}`) ||
  permissions.includes(`${resource}/${action}`);

export const canViewAccessControl = (permissions: string[]): boolean =>
  hasPermission(permissions, 'roles', 'read') ||
  hasPermission(permissions, 'permissions', 'read') ||
  (hasPermission(permissions, 'users', 'read') &&
    hasPermission(permissions, 'users', 'assign_roles'));

export const canCreateGenealogy = (permissions: string[]): boolean =>
  hasPermission(permissions, 'genealogies', 'create');
