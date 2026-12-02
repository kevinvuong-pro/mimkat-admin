import { it, expect, describe } from 'vitest';

import { hasPermission } from './permissions';

describe('hasPermission', () => {
  it('matches exact and wildcard permissions', () => {
    expect(hasPermission(['roles/read'], 'roles', 'read')).toBe(true);
    expect(hasPermission(['roles/*'], 'roles', 'delete')).toBe(true);
    expect(hasPermission(['*/read'], 'users', 'read')).toBe(true);
    expect(hasPermission(['*/*'], 'users', 'assign_roles')).toBe(true);
  });

  it('does not match unrelated permissions', () => {
    expect(hasPermission(['roles/read'], 'users', 'read')).toBe(false);
  });
});
