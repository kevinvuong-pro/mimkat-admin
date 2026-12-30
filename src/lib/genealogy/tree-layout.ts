import dagre from '@dagrejs/dagre';

import type { GraphEdge, GraphPersonNode, GenealogyGraphData } from '@/types/genealogy';

export const TREE_NODE_WIDTH = 264;
export const TREE_NODE_HEIGHT = 128;
const SPOUSE_HORIZONTAL_GAP = TREE_NODE_WIDTH + 48;

/**
 * Computes 1-based generation numbers (`Đời 1`, `Đời 2`, ...) across a genealogy graph.
 *
 * Key invariant:
 * - Bloodline roots (persons with no parents who are NOT married solely to someone with parents)
 *   anchor Generation 1.
 * - Married-in spouses (persons with 0 parents in this genealogy who are married to a descendant
 *   at Generation k) align to Generation k instead of floating up to Generation 1, and propagate
 *   Generation k + 1 down to any children.
 */
export function computeGenerations(graph: GenealogyGraphData): Map<string, number> {
  const gen = new Map<string, number>();
  const nodeIds = new Set(graph.nodes.map((n) => n.id));
  const childrenByParent = new Map<string, string[]>();
  const parentsByChild = new Map<string, string[]>();
  const spousesByPerson = new Map<string, string[]>();

  for (const e of graph.edges) {
    if (!nodeIds.has(e.source) || !nodeIds.has(e.target)) continue;
    if (e.kind === 'PARENT_CHILD') {
      childrenByParent.set(e.source, [...(childrenByParent.get(e.source) ?? []), e.target]);
      parentsByChild.set(e.target, [...(parentsByChild.get(e.target) ?? []), e.source]);
    } else if (e.kind === 'MARRIAGE') {
      spousesByPerson.set(e.source, [...(spousesByPerson.get(e.source) ?? []), e.target]);
      spousesByPerson.set(e.target, [...(spousesByPerson.get(e.target) ?? []), e.source]);
    }
  }

  const hasParents = (id: string) => (parentsByChild.get(id) ?? []).length > 0;

  // True roots: no parents AND not exclusively married to partners who DO have parents
  const primaryRoots = graph.nodes.filter((n) => {
    if (hasParents(n.id)) return false;
    const spouses = spousesByPerson.get(n.id) ?? [];
    if (spouses.length === 0) return true;
    const allSpousesHaveParents = spouses.every((spId) => hasParents(spId));
    return !allSpousesHaveParents;
  });

  const propagateChildren = (seedIds: string[]) => {
    const queue = [...seedIds];
    let iterations = 0;
    const maxIterations = Math.max(graph.nodes.length * 4, 32);

    while (queue.length > 0 && iterations < maxIterations) {
      iterations += 1;
      const currId = queue.shift()!;
      const currLevel = gen.get(currId) ?? 1;
      for (const childId of childrenByParent.get(currId) ?? []) {
        const nextLevel = currLevel + 1;
        if ((gen.get(childId) ?? 0) < nextLevel) {
          gen.set(childId, nextLevel);
          queue.push(childId);
        }
      }
    }
  };

  for (const r of primaryRoots) {
    gen.set(r.id, 1);
  }
  propagateChildren(primaryRoots.map((r) => r.id));

  // Align married-in rootless spouses to their partner's computed generation, then re-propagate to children
  let changed = true;
  let pass = 0;
  while (changed && pass < 6) {
    changed = false;
    pass += 1;
    const updatedSpouses: string[] = [];

    for (const node of graph.nodes) {
      if (hasParents(node.id)) continue;
      const spouses = spousesByPerson.get(node.id) ?? [];
      let maxPartnerGen = gen.get(node.id) ?? 0;
      for (const spId of spouses) {
        const spGen = gen.get(spId);
        if (spGen !== undefined && spGen > maxPartnerGen) {
          maxPartnerGen = spGen;
        }
      }
      if (maxPartnerGen > 0 && gen.get(node.id) !== maxPartnerGen) {
        gen.set(node.id, maxPartnerGen);
        updatedSpouses.push(node.id);
        changed = true;
      }
    }

    if (updatedSpouses.length > 0) {
      propagateChildren(updatedSpouses);
    }
  }

  for (const n of graph.nodes) {
    if (!gen.has(n.id)) {
      gen.set(n.id, 1);
    }
  }

  return gen;
}

export function computeDefaultCollapsedFemaleIds(graph: GenealogyGraphData): Set<string> {
  const parentsByChild = new Map<string, number>();
  const childrenByParent = new Map<string, number>();

  for (const edge of graph.edges) {
    if (edge.kind !== 'PARENT_CHILD') continue;
    parentsByChild.set(edge.target, (parentsByChild.get(edge.target) ?? 0) + 1);
    childrenByParent.set(edge.source, (childrenByParent.get(edge.source) ?? 0) + 1);
  }

  const collapsed = new Set<string>();
  for (const node of graph.nodes) {
    const hasParent = (parentsByChild.get(node.id) ?? 0) > 0;
    const hasChildren = node.childCount > 0 || (childrenByParent.get(node.id) ?? 0) > 0;
    if (node.gender === 'FEMALE' && hasParent && hasChildren) {
      collapsed.add(node.id);
    }
  }
  return collapsed;
}

export function computeCollapsedHiddenIds(
  edges: GraphEdge[],
  collapsedIds: ReadonlySet<string>,
): Set<string> {
  const hidden = new Set<string>();
  if (collapsedIds.size === 0) return hidden;

  const childrenByParent = new Map<string, string[]>();
  const parentsByChild = new Map<string, string[]>();
  for (const edge of edges) {
    if (edge.kind !== 'PARENT_CHILD') continue;
    const childList = childrenByParent.get(edge.source);
    if (childList) childList.push(edge.target);
    else childrenByParent.set(edge.source, [edge.target]);

    const parentList = parentsByChild.get(edge.target);
    if (parentList) parentList.push(edge.source);
    else parentsByChild.set(edge.target, [edge.source]);
  }

  // Only hide a child when ALL of its parents are either collapsed or already hidden.
  // This keeps descendants visible if the other parent's branch is still expanded.
  const queue = [...collapsedIds];
  while (queue.length > 0) {
    const curr = queue.shift()!;
    for (const childId of childrenByParent.get(curr) ?? []) {
      if (hidden.has(childId)) continue;
      const parents = parentsByChild.get(childId) ?? [];
      const allParentsBlocked =
        parents.length > 0 && parents.every((pId) => collapsedIds.has(pId) || hidden.has(pId));
      if (allParentsBlocked) {
        hidden.add(childId);
        queue.push(childId);
      }
    }
  }
  return hidden;
}

/**
 * Computes topological (x, y) node coordinates via Dagre and aligns married-in rootless spouses
 * onto the exact same horizontal row next to their spouse without overlapping sibling nodes.
 */
export function computeTreePositions(
  persons: GraphPersonNode[],
  edges: GraphEdge[],
  generations: ReadonlyMap<string, number>,
): Map<string, { x: number; y: number }> {
  const visibleIds = new Set(persons.map((p) => p.id));
  const parentsByChild = new Map<string, string[]>();
  const spousesByPerson = new Map<string, string[]>();

  for (const edge of edges) {
    if (!visibleIds.has(edge.source) || !visibleIds.has(edge.target)) continue;
    if (edge.kind === 'PARENT_CHILD') {
      parentsByChild.set(edge.target, [...(parentsByChild.get(edge.target) ?? []), edge.source]);
    } else if (edge.kind === 'MARRIAGE') {
      spousesByPerson.set(edge.source, [...(spousesByPerson.get(edge.source) ?? []), edge.target]);
      spousesByPerson.set(edge.target, [...(spousesByPerson.get(edge.target) ?? []), edge.source]);
    }
  }

  // Pair married-in rootless spouses with their partner, AND pair root couples together side-by-side
  const marriedInSpouseAnchor = new Map<string, string>();
  const personById = new Map(persons.map((p) => [p.id, p]));

  for (const person of persons) {
    const hasVisibleParent = (parentsByChild.get(person.id) ?? []).length > 0;
    if (hasVisibleParent) continue;
    const partners = spousesByPerson.get(person.id) ?? [];
    const anchoredPartner = partners.find(
      (partnerId) =>
        (parentsByChild.get(partnerId) ?? []).length > 0 || (generations.get(partnerId) ?? 1) > 1,
    );
    if (anchoredPartner && !marriedInSpouseAnchor.has(anchoredPartner)) {
      marriedInSpouseAnchor.set(person.id, anchoredPartner);
    }
  }

  for (const edge of edges) {
    if (edge.kind !== 'MARRIAGE') continue;
    if (!visibleIds.has(edge.source) || !visibleIds.has(edge.target)) continue;
    if (marriedInSpouseAnchor.has(edge.source) || marriedInSpouseAnchor.has(edge.target)) continue;
    const sourceHasParent = (parentsByChild.get(edge.source) ?? []).length > 0;
    const targetHasParent = (parentsByChild.get(edge.target) ?? []).length > 0;
    if (sourceHasParent || targetHasParent) continue;

    // Pair root couple on the exact same row (prefer MALE as left anchor)
    const sourceGender = personById.get(edge.source)?.gender;
    const targetGender = personById.get(edge.target)?.gender;
    const sourceIsAnchor =
      sourceGender === 'MALE' && targetGender !== 'MALE'
        ? true
        : targetGender === 'MALE' && sourceGender !== 'MALE'
          ? false
          : edge.source < edge.target;
    const anchorId = sourceIsAnchor ? edge.source : edge.target;
    const spouseId = sourceIsAnchor ? edge.target : edge.source;
    if (!marriedInSpouseAnchor.has(anchorId) && !marriedInSpouseAnchor.has(spouseId)) {
      marriedInSpouseAnchor.set(spouseId, anchorId);
    }
  }

  const g = new dagre.graphlib.Graph().setDefaultEdgeLabel(() => ({}));
  g.setGraph({ marginx: 32, marginy: 32, nodesep: 64, ranksep: 104, rankdir: 'TB' });

  const attachedCountByAnchor = new Map<string, number>();
  for (const anchorId of marriedInSpouseAnchor.values()) {
    attachedCountByAnchor.set(anchorId, (attachedCountByAnchor.get(anchorId) ?? 0) + 1);
  }

  for (const person of persons) {
    if (marriedInSpouseAnchor.has(person.id)) continue;
    // Reserve wider horizontal footprint when a bloodline node has attached married-in spouse(s)
    const attachedCount = attachedCountByAnchor.get(person.id) ?? 0;
    g.setNode(person.id, {
      height: TREE_NODE_HEIGHT,
      width: TREE_NODE_WIDTH + attachedCount * SPOUSE_HORIZONTAL_GAP,
    });
  }

  for (const edge of edges) {
    if (edge.kind !== 'PARENT_CHILD') continue;
    if (!visibleIds.has(edge.source) || !visibleIds.has(edge.target)) continue;
    // Route child edges of a married-in spouse through their anchored partner for Dagre ranking
    const effectiveSource = marriedInSpouseAnchor.get(edge.source) ?? edge.source;
    if (!marriedInSpouseAnchor.has(edge.target) && effectiveSource !== edge.target) {
      g.setEdge(effectiveSource, edge.target);
    }
  }

  dagre.layout(g);

  const positions = new Map<string, { x: number; y: number }>();
  const attachedOffsetCount = new Map<string, number>();

  for (const person of persons) {
    if (marriedInSpouseAnchor.has(person.id)) continue;
    const pos = g.node(person.id);
    if (!pos) {
      positions.set(person.id, { x: 0, y: 0 });
      continue;
    }
    const attachedCount = attachedCountByAnchor.get(person.id) ?? 0;
    const totalWidth = TREE_NODE_WIDTH + attachedCount * SPOUSE_HORIZONTAL_GAP;
    positions.set(person.id, {
      x: pos.x - totalWidth / 2,
      y: pos.y - TREE_NODE_HEIGHT / 2,
    });
  }

  for (const [spouseId, anchorId] of marriedInSpouseAnchor.entries()) {
    const anchorPos = positions.get(anchorId) ?? { x: 0, y: 0 };
    const index = (attachedOffsetCount.get(anchorId) ?? 0) + 1;
    attachedOffsetCount.set(anchorId, index);
    positions.set(spouseId, {
      y: anchorPos.y,
      x: anchorPos.x + index * SPOUSE_HORIZONTAL_GAP,
    });
  }

  return positions;
}
