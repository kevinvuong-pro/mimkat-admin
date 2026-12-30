import { it, expect, describe } from 'vitest';

import { hasPermission, canCreateGenealogy, canViewAccessControl } from './permissions';

describe('hasPermission & route permission guards', () => {
  it('matches exact and wildcard permissions', () => {
    expect(hasPermission(['roles/read'], 'roles', 'read')).toBe(true);
    expect(hasPermission(['roles/*'], 'roles', 'delete')).toBe(true);
    expect(hasPermission(['*/read'], 'users', 'read')).toBe(true);
    expect(hasPermission(['*/*'], 'users', 'assign_roles')).toBe(true);
  });

  it('does not match unrelated permissions', () => {
    expect(hasPermission(['roles/read'], 'users', 'read')).toBe(false);
  });

  it('determines access-control visibility strictly for RBAC tabs without conflating audit/read', () => {
    expect(canViewAccessControl(['roles/read'])).toBe(true);
    expect(canViewAccessControl(['permissions/read'])).toBe(true);
    expect(canViewAccessControl(['users/read', 'users/assign_roles'])).toBe(true);
    expect(canViewAccessControl(['audit/read'])).toBe(false);
    expect(canViewAccessControl(['users/read'])).toBe(false);
    expect(canViewAccessControl(['chat/read'])).toBe(false);
  });

  it('checks genealogy creation permissions', () => {
    expect(canCreateGenealogy(['genealogies/create'])).toBe(true);
    expect(canCreateGenealogy(['*/*'])).toBe(true);
    expect(canCreateGenealogy(['chat/read'])).toBe(false);
  });
});
