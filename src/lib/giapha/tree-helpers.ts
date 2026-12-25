import { hasPermission } from '@/lib/auth/permissions';
import type { TreeSpouseView, TraditionalTreeNode, MaternalGenealogyTarget } from '@/types/giapha';

export interface MarriageChildrenGroup {
  key: string;
  title: null | string;
  spouse: null | TreeSpouseView;
  children: TraditionalTreeNode[];
}

/**
 * Groups a father/ancestor node's children cleanly by each marriage so children
 * of multiple wives are never merged or misattributed on the patrilineal tree.
 */
export function groupChildrenByMarriage(node: TraditionalTreeNode): MarriageChildrenGroup[] {
  if (node.children.length === 0) return [];

  const byMarriage = new Map<string, TraditionalTreeNode[]>();
  const unassigned: TraditionalTreeNode[] = [];
  const childById = new Map(node.children.map((c) => [c.personId, c]));
  const assignedIds = new Set<string>();

  for (const spouse of node.spouses) {
    const list: TraditionalTreeNode[] = [];
    for (const cid of spouse.childrenIds) {
      const child = childById.get(cid);
      if (child && !assignedIds.has(cid)) {
        list.push(child);
        assignedIds.add(cid);
      }
    }
    for (const child of node.children) {
      if (child.parentMarriageId === spouse.marriageId && !assignedIds.has(child.personId)) {
        list.push(child);
        assignedIds.add(child.personId);
      }
    }
    if (list.length > 0) {
      byMarriage.set(spouse.marriageId, list);
    }
  }

  for (const child of node.children) {
    if (!assignedIds.has(child.personId)) {
      unassigned.push(child);
    }
  }

  const groups: MarriageChildrenGroup[] = [];
  const hasMultipleMarriagesOrMixed =
    node.spouses.length > 1 || (byMarriage.size > 0 && unassigned.length > 0);

  for (const spouse of node.spouses) {
    const children = byMarriage.get(spouse.marriageId);
    if (!children || children.length === 0) continue;
    groups.push({
      spouse,
      children,
      key: spouse.marriageId,
      title: hasMultipleMarriagesOrMixed
        ? `Con của cuộc hôn nhân ${node.fullName} – ${spouse.fullName}${
            spouse.marriageOrder ? ` (Đời vợ/chồng #${spouse.marriageOrder})` : ''
          }`
        : `Con của ${node.fullName} & ${spouse.fullName}`,
    });
  }

  if (unassigned.length > 0) {
    groups.push({
      spouse: null,
      key: 'unassigned',
      children: unassigned,
      title: byMarriage.size > 0 ? 'Con riêng / Con nuôi / Chưa gắn cuộc hôn nhân cụ thể' : null,
    });
  }

  return groups;
}

/**
 * Determines whether the "Mở gia phả dòng họ" button may be rendered for a spouse/female node
 * and returns the target route if authorized by the backend.
 */
export function resolveMaternalNavigationHref(
  maternalGenealogy: null | undefined | MaternalGenealogyTarget,
): null | string {
  if (!maternalGenealogy || !maternalGenealogy.genealogyId) {
    return null;
  }
  return `/genealogies/${maternalGenealogy.genealogyId}/tree`;
}

/**
 * Global RBAC UI action visibility helper for Genealogy pages.
 */
export function computeGenealogyUiPermissions(permissions: string[] = []) {
  const canUpdateGenealogy = hasPermission(permissions, 'genealogies', 'update');
  const canDeleteGenealogy = hasPermission(permissions, 'genealogies', 'delete');
  const canCreateRelationship = hasPermission(permissions, 'relationships', 'create');
  const canUpdateRelationship = hasPermission(permissions, 'relationships', 'update');
  const canDeleteRelationship = hasPermission(permissions, 'relationships', 'delete');
  const canManageKinshipRules = hasPermission(permissions, 'kinship', 'manage_rules');
  const canPropose = hasPermission(permissions, 'approvals', 'create');

  return {
    canPropose,
    canDeleteGenealogy,
    canUpdateGenealogy,
    canCreateRelationship,
    canDeleteRelationship,
    canManageKinshipRules,
    canUpdateRelationship,
    isReadOnlyGuest: !canUpdateGenealogy && !canCreateRelationship && !canPropose,
  };
}
