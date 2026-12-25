import { it, expect, describe } from 'vitest';

import { hasPermission, hasSystemAdminRole, canViewAccessControl } from './permissions';

describe('hasPermission, hasSystemAdminRole & canViewAccessControl', () => {
  it('matches exact and scoped permissions without allowing global */* wildcard', () => {
    expect(hasPermission(['roles/read'], 'roles', 'read')).toBe(true);
    expect(hasPermission(['roles/*'], 'roles', 'delete')).toBe(true);
    expect(hasPermission(['*/read'], 'users', 'read')).toBe(true);
    expect(hasPermission(['*/*'], 'genealogies', 'read')).toBe(false);
  });

  it('detects the system-admin role accurately from assigned roles', () => {
    expect(hasSystemAdminRole([{ name: 'system-admin' }])).toBe(true);
    expect(hasSystemAdminRole([{ name: 'admin' }, { name: 'user' }])).toBe(false);
    expect(hasSystemAdminRole([])).toBe(false);
    expect(hasSystemAdminRole(undefined)).toBe(false);
  });

  it('does not match unrelated permissions', () => {
    expect(hasPermission(['roles/read'], 'users', 'read')).toBe(false);
  });

  it('determines access-control visibility across roles, permissions, and user role assignment', () => {
    expect(canViewAccessControl(['roles/read'])).toBe(true);
    expect(canViewAccessControl(['permissions/read'])).toBe(true);
    expect(canViewAccessControl(['users/read', 'users/assign_roles'])).toBe(true);
    expect(canViewAccessControl(['users/read'])).toBe(false);
    expect(canViewAccessControl(['chat/read'])).toBe(false);
  });
});
