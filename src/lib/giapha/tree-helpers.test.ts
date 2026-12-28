import { it, expect, describe } from 'vitest';

import type { TraditionalTreeNode } from '@/types/giapha';
import { groupChildrenByMarriage, computeGenealogyUiPermissions } from '@/lib/giapha/tree-helpers';

const makeNode = (
  personId: string,
  fullName: string,
  extra?: Partial<TraditionalTreeNode>,
): TraditionalTreeNode => ({
  fullName,
  personId,
  spouses: [],
  children: [],
  gender: 'MALE',
  avatarUrl: null,
  birthYear: 1980,
  deathYear: null,
  commonName: null,
  motherName: null,
  generationIndex: 2,
  livingStatus: 'ALIVE',
  parentMarriageId: null,
  birthOrderInFamily: null,
  recordedChildrenCount: 0,
  unassignedChildrenCount: 0,
  isLeafInTraditionalView: false,
  verificationStatus: 'CONFIRMED',
  ...extra,
});

describe('Frontend GiaPha Tree & RBAC UI Permissions', () => {
  it('separates children of Father X with Wife Y (Y1) and Wife Z (Z1, Z2) into distinct marriage groups', () => {
    const y1 = makeNode('y1', 'Con Y1', { motherName: 'Bà Y', parentMarriageId: 'm-xy' });
    const z1 = makeNode('z1', 'Con Z1', { motherName: 'Bà Z', parentMarriageId: 'm-xz' });
    const z2 = makeNode('z2', 'Con Z2', {
      gender: 'FEMALE',
      motherName: 'Bà Z',
      parentMarriageId: 'm-xz',
      recordedChildrenCount: 2,
      isLeafInTraditionalView: true,
    });

    const fatherX = makeNode('x', 'Ông X', {
      generationIndex: 1,
      children: [y1, z1, z2],
      spouses: [
        {
          personId: 'y',
          birthYear: 1955,
          deathYear: null,
          commonName: null,
          fullName: 'Bà Y',
          gender: 'FEMALE',
          marriageOrder: 1,
          marriageId: 'm-xy',
          childrenIds: ['y1'],
          livingStatus: 'ALIVE',
          marriageStatus: 'CURRENT',
        },
        {
          personId: 'z',
          birthYear: 1960,
          deathYear: null,
          commonName: null,
          fullName: 'Bà Z',
          gender: 'FEMALE',
          marriageOrder: 2,
          marriageId: 'm-xz',
          livingStatus: 'ALIVE',
          childrenIds: ['z1', 'z2'],
          marriageStatus: 'CURRENT',
        },
      ],
    });

    const groups = groupChildrenByMarriage(fatherX);
    expect(groups).toHaveLength(2);
    expect(groups[0].key).toBe('m-xy');
    expect(groups[0].children.map((c) => c.personId)).toEqual(['y1']);
    expect(groups[0].title).toContain('Ông X – Bà Y');

    expect(groups[1].key).toBe('m-xz');
    expect(groups[1].children.map((c) => c.personId)).toEqual(['z1', 'z2']);
    expect(groups[1].title).toContain('Ông X – Bà Z');
  });

  it('computes RBAC action visibility for MEMBER, ADMIN, and isolated system-admin', () => {
    const member = computeGenealogyUiPermissions(
      ['genealogies/read', 'approvals/create'],
      'MEMBER',
    );
    expect(member.isAdmin).toBe(false);
    expect(member.isReadOnlyMember).toBe(true);
    expect(member.canPropose).toBe(true);
    expect(member.canUpdateGenealogy).toBe(false);
    expect(member.canDeleteGenealogy).toBe(false);

    const admin = computeGenealogyUiPermissions(
      [
        'genealogies/read',
        'genealogies/update',
        'genealogies/delete',
        'relationships/create',
        'approvals/read',
        'approvals/review',
      ],
      'ADMIN',
    );
    expect(admin.isAdmin).toBe(true);
    expect(admin.canUpdateGenealogy).toBe(true);
    expect(admin.canDeleteGenealogy).toBe(true);
    expect(admin.canManageRelationships).toBe(true);
    expect(admin.canPropose).toBe(false);

    const sysAdmin = computeGenealogyUiPermissions([
      'roles/read',
      'roles/update',
      'permissions/manage',
      'users/assign_roles',
      'chat/manage_groups',
      'notifications/create',
    ]);
    expect(sysAdmin.isAdmin).toBe(false);
    expect(sysAdmin.canUpdateGenealogy).toBe(false);
    expect(sysAdmin.canDeleteGenealogy).toBe(false);
    expect(sysAdmin.canPropose).toBe(false);
  });
});
