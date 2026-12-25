import { it, expect, describe } from 'vitest';

import {
  groupChildrenByMarriage,
  computeGenealogyUiPermissions,
  resolveMaternalNavigationHref,
} from '@/lib/giapha/tree-helpers';
import type { TraditionalTreeNode } from '@/types/giapha';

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
  maternalGenealogy: null,
  birthOrderInFamily: null,
  recordedChildrenCount: 0,
  unassignedChildrenCount: 0,
  isLeafInTraditionalView: false,
  verificationStatus: 'CONFIRMED',
  ...extra,
});

describe('Frontend GiaPha Tree, Maternal Navigation & UI Permissions (Sections 6, 7 & 14)', () => {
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
          maternalGenealogy: {
            slug: 'ho-y',
            surname: 'Trần',
            genealogyId: 'g-y',
            accessLevel: 'VIEW',
            visibility: 'PUBLIC',
            connectorName: 'Bà Y',
            connectorPersonId: 'y',
            genealogyName: 'Gia phả họ Y',
          },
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
          maternalGenealogy: null, // Viewer Y1 is NOT allowed to navigate to co-wife Z's clan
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

    // Frontend maternal navigation button href check for viewer Y1:
    expect(resolveMaternalNavigationHref(fatherX.spouses[0].maternalGenealogy)).toBe(
      '/genealogies/g-y/tree',
    );
    expect(resolveMaternalNavigationHref(fatherX.spouses[1].maternalGenealogy)).toBeNull();
  });

  it('hides unauthorized actions for Guest, Member, Branch Admin, and Genealogy Admin', () => {
    const guest = computeGenealogyUiPermissions({ accessLevel: 'VIEW', editableBranchIds: [] });
    expect(guest.isReadOnlyGuest).toBe(true);
    expect(guest.canEditSomeScope).toBe(false);
    expect(guest.canPropose).toBe(false);
    expect(guest.isAdmin).toBe(false);

    const member = computeGenealogyUiPermissions({ editableBranchIds: [], accessLevel: 'PROPOSE' });
    expect(member.isReadOnlyGuest).toBe(false);
    expect(member.canPropose).toBe(true);
    expect(member.canEditSomeScope).toBe(false);
    expect(member.isAdmin).toBe(false);

    const branchAdmin = computeGenealogyUiPermissions({
      accessLevel: 'PROPOSE',
      editableBranchIds: ['branch-1'],
    });
    expect(branchAdmin.canEditSomeScope).toBe(true);
    expect(branchAdmin.isGenealogyEditor).toBe(false);
    expect(branchAdmin.isAdmin).toBe(false);

    const genealogyAdmin = computeGenealogyUiPermissions({
      accessLevel: 'ADMIN',
      editableBranchIds: ['branch-1', 'branch-2'],
    });
    expect(genealogyAdmin.isAdmin).toBe(true);
    expect(genealogyAdmin.isGenealogyEditor).toBe(true);
    expect(genealogyAdmin.canEditSomeScope).toBe(true);
  });
});
