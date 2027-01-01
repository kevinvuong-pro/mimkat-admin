import type { GraphEdge, GraphPersonNode } from '@/types/genealogy';

export interface RelatedExclusionSets {
  spouseIds: Set<string>;
  ancestorIds: Set<string>;
  descendantIds: Set<string>;
  activeSpouseIds: Set<string>;
  biologicalParentCount: number;
  existingChildIds: Set<string>;
  existingParentIds: Set<string>;
}

/**
 * Computes relationship exclusion sets around `personId` from the loaded graph edges
 * so client-side pickers only show valid candidates and avoid predictable backend errors.
 */
export function computeRelatedExclusions(
  personId: string,
  edges: GraphEdge[],
): RelatedExclusionSets {
  const parentsByChild = new Map<string, string[]>();
  const childrenByParent = new Map<string, string[]>();
  const spouseIds = new Set<string>();
  const activeSpouseIds = new Set<string>();
  const existingChildIds = new Set<string>();
  const existingParentIds = new Set<string>();
  let biologicalParentCount = 0;

  for (const edge of edges) {
    if (edge.kind === 'PARENT_CHILD') {
      const pList = parentsByChild.get(edge.target);
      if (pList) pList.push(edge.source);
      else parentsByChild.set(edge.target, [edge.source]);

      const cList = childrenByParent.get(edge.source);
      if (cList) cList.push(edge.target);
      else childrenByParent.set(edge.source, [edge.target]);

      if (edge.target === personId) {
        existingParentIds.add(edge.source);
        if (edge.type === 'BIOLOGICAL') biologicalParentCount += 1;
      }
      if (edge.source === personId) {
        existingChildIds.add(edge.target);
      }
    } else if (edge.kind === 'MARRIAGE') {
      if (edge.source === personId) {
        spouseIds.add(edge.target);
        if (edge.status === 'CURRENT') activeSpouseIds.add(edge.target);
      } else if (edge.target === personId) {
        spouseIds.add(edge.source);
        if (edge.status === 'CURRENT') activeSpouseIds.add(edge.source);
      }
    }
  }

  const ancestorIds = new Set<string>();
  let frontier = [personId];
  while (frontier.length > 0) {
    const next: string[] = [];
    for (const id of frontier) {
      for (const parentId of parentsByChild.get(id) ?? []) {
        if (!ancestorIds.has(parentId)) {
          ancestorIds.add(parentId);
          next.push(parentId);
        }
      }
    }
    frontier = next;
  }

  const descendantIds = new Set<string>();
  frontier = [personId];
  while (frontier.length > 0) {
    const next: string[] = [];
    for (const id of frontier) {
      for (const childId of childrenByParent.get(id) ?? []) {
        if (!descendantIds.has(childId)) {
          descendantIds.add(childId);
          next.push(childId);
        }
      }
    }
    frontier = next;
  }

  return {
    spouseIds,
    ancestorIds,
    descendantIds,
    activeSpouseIds,
    existingChildIds,
    existingParentIds,
    biologicalParentCount,
  };
}

export function filterPersonsByQuery(persons: GraphPersonNode[], query: string): GraphPersonNode[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return persons;
  return persons.filter((p) => {
    const year = p.birthYear ? String(p.birthYear) : '';
    return p.fullName.toLowerCase().includes(normalized) || year.includes(normalized);
  });
}
