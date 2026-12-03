export const hasPermission = (permissions: string[], resource: string, action: string): boolean =>
  permissions.includes('*/*') ||
  permissions.includes(`${resource}/*`) ||
  permissions.includes(`*/${action}`) ||
  permissions.includes(`${resource}/${action}`);
