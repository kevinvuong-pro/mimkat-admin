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
  branchId: null,
  gender: 'MALE',
  avatarUrl: null,
  birthYear: 1980,
  deathYear: null,
  branchName: null,
  branchRole: null,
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

describe('Frontend GiaPha Tree, Maternal Navigation & Global RBAC UI Permissions', () => {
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

  it('computes Global RBAC action visibility for guest, standard user, Biên tập viên gia phả, admin, and isolated system-admin', () => {
    const guest = computeGenealogyUiPermissions(['genealogies/read']);
    expect(guest.isReadOnlyGuest).toBe(true);
    expect(guest.canUpdateGenealogy).toBe(false);
    expect(guest.canCreateRelationship).toBe(false);
    expect(guest.canPropose).toBe(false);

    const standardUser = computeGenealogyUiPermissions([
      'genealogies/read',
      'relationships/read',
      'approvals/read',
      'approvals/create',
    ]);
    expect(standardUser.isReadOnlyGuest).toBe(false);
    expect(standardUser.canPropose).toBe(true);
    expect(standardUser.canUpdateGenealogy).toBe(false);
    expect(standardUser.canCreateRelationship).toBe(false);

    const editor = computeGenealogyUiPermissions([
      'genealogies/read',
      'genealogies/update',
      'relationships/create',
      'relationships/delete',
      'kinship/manage_rules',
    ]);
    expect(editor.canUpdateGenealogy).toBe(true);
    expect(editor.canDeleteGenealogy).toBe(false);
    expect(editor.canCreateRelationship).toBe(true);
    expect(editor.canDeleteRelationship).toBe(true);
    expect(editor.canManageKinshipRules).toBe(true);

    // system-admin holds only platform/chat/notifications/audit permissions — zero genealogy intervention
    const sysAdmin = computeGenealogyUiPermissions([
      'roles/read',
      'roles/update',
      'permissions/manage',
      'users/assign_roles',
      'chat/manage_groups',
      'notifications/create',
      'audit/read',
    ]);
    expect(sysAdmin.canUpdateGenealogy).toBe(false);
    expect(sysAdmin.canDeleteGenealogy).toBe(false);
    expect(sysAdmin.canCreateRelationship).toBe(false);
    expect(sysAdmin.canDeleteRelationship).toBe(false);
    expect(sysAdmin.canManageKinshipRules).toBe(false);
    expect(sysAdmin.canPropose).toBe(false);

    // Clan admin holds explicit genealogy management permissions
    const clanAdmin = computeGenealogyUiPermissions([
      'genealogies/read',
      'genealogies/update',
      'genealogies/delete',
      'relationships/create',
      'relationships/delete',
      'kinship/manage_rules',
      'approvals/create',
    ]);
    expect(clanAdmin.canUpdateGenealogy).toBe(true);
    expect(clanAdmin.canDeleteGenealogy).toBe(true);
    expect(clanAdmin.canCreateRelationship).toBe(true);
    expect(clanAdmin.canDeleteRelationship).toBe(true);
    expect(clanAdmin.canManageKinshipRules).toBe(true);
    expect(clanAdmin.canPropose).toBe(true);

    // When a Clan A admin views Clan B where they are only a regular MEMBER, edit actions are hidden!
    const clanAAdminViewingClanBAsMember = computeGenealogyUiPermissions(
      [
        'genealogies/read',
        'genealogies/update',
        'genealogies/delete',
        'relationships/create',
        'relationships/delete',
        'kinship/manage_rules',
        'approvals/create',
      ],
      'MEMBER',
    );
    expect(clanAAdminViewingClanBAsMember.canUpdateGenealogy).toBe(false);
    expect(clanAAdminViewingClanBAsMember.canDeleteGenealogy).toBe(false);
    expect(clanAAdminViewingClanBAsMember.canCreateRelationship).toBe(false);
    expect(clanAAdminViewingClanBAsMember.canManageKinshipRules).toBe(false);
    expect(clanAAdminViewingClanBAsMember.canPropose).toBe(true);

    // BRANCH_ADMIN cannot delete genealogy or manage clan-wide kinship rules
    const branchAdminOnClan = computeGenealogyUiPermissions(
      [
        'genealogies/read',
        'genealogies/update',
        'genealogies/delete',
        'relationships/create',
        'relationships/delete',
        'kinship/manage_rules',
        'approvals/create',
      ],
      'BRANCH_ADMIN',
    );
    expect(branchAdminOnClan.canUpdateGenealogy).toBe(true);
    expect(branchAdminOnClan.canCreateRelationship).toBe(true);
    expect(branchAdminOnClan.canDeleteGenealogy).toBe(false);
    expect(branchAdminOnClan.canDeleteRelationship).toBe(false);
    expect(branchAdminOnClan.canManageKinshipRules).toBe(false);
  });
});
