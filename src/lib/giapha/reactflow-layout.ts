import { type Edge, type Node } from '@xyflow/react';

import type { UnlinkedTreeMember, TraditionalTreeNode } from '@/types/giapha';

export interface FamilyFlowNodeData extends Record<string, unknown> {
  depth: number;
  hasChildren: boolean;
  isCollapsed: boolean;
  isHighlighted?: boolean;
  node: TraditionalTreeNode;
  onToggleCollapse: (personId: string) => void;
  onSelectPerson: (node: TraditionalTreeNode) => void;
}

export type FamilyFlowNode = Node<FamilyFlowNodeData, 'familyPerson'>;

const NODE_WIDTH = 284;
const VERTICAL_GAP = 104;
const HORIZONTAL_GAP = 48;
const NODE_BASE_HEIGHT = 136;
const SPOUSE_ROW_HEIGHT = 36;

const MARRIAGE_EDGE_COLORS = ['#2563eb', '#0d9488', '#7c3aed', '#d97706'];

function estimateNodeHeight(node: TraditionalTreeNode): number {
  return NODE_BASE_HEIGHT + node.spouses.length * SPOUSE_ROW_HEIGHT;
}

interface LayoutOptions {
  collapsedIds: Set<string>;
  highlightedIds?: Set<string>;
  unlinkedMembers?: UnlinkedTreeMember[];
  onToggleCollapse: (personId: string) => void;
  onSelectPerson: (node: TraditionalTreeNode) => void;
}

/**
 * Deterministic subtree-width-based layout for Vietnamese patrilineal family trees.
 * Guarantees zero overlap between sibling subtrees and clear generational alignment.
 */
export function buildPatrilinealFlowGraph(
  roots: TraditionalTreeNode[],
  options: LayoutOptions,
): { edges: Edge[]; nodes: FamilyFlowNode[] } {
  const nodes: FamilyFlowNode[] = [];
  const edges: Edge[] = [];
  const widthCache = new Map<string, number>();

  const getVisibleChildren = (node: TraditionalTreeNode): TraditionalTreeNode[] => {
    if (options.collapsedIds.has(node.personId)) return [];
    return node.children;
  };

  const computeSubtreeWidth = (node: TraditionalTreeNode): number => {
    const cached = widthCache.get(node.personId);
    if (cached !== undefined) return cached;

    const children = getVisibleChildren(node);
    if (children.length === 0) {
      widthCache.set(node.personId, NODE_WIDTH);
      return NODE_WIDTH;
    }

    const totalChildrenWidth =
      children.reduce((sum, child) => sum + computeSubtreeWidth(child), 0) +
      Math.max(0, children.length - 1) * HORIZONTAL_GAP;

    const width = Math.max(NODE_WIDTH, totalChildrenWidth);
    widthCache.set(node.personId, width);
    return width;
  };

  const maxHeightByDepth = new Map<number, number>();
  const measureDepthHeights = (node: TraditionalTreeNode, depth: number) => {
    const h = estimateNodeHeight(node);
    maxHeightByDepth.set(depth, Math.max(maxHeightByDepth.get(depth) ?? NODE_BASE_HEIGHT, h));
    for (const child of getVisibleChildren(node)) {
      measureDepthHeights(child, depth + 1);
    }
  };
  for (const root of roots) {
    measureDepthHeights(root, 0);
  }

  const yByDepth = new Map<number, number>();
  let currentY = 0;
  const maxDepth = Math.max(0, ...maxHeightByDepth.keys());
  for (let d = 0; d <= maxDepth; d++) {
    yByDepth.set(d, currentY);
    currentY += (maxHeightByDepth.get(d) ?? NODE_BASE_HEIGHT) + VERTICAL_GAP;
  }

  const placeNode = (
    node: TraditionalTreeNode,
    depth: number,
    leftX: number,
    parentId?: string,
    parentSpouseOrderByMarriageId?: Map<string, number>,
    parentHasMultipleMarriages?: boolean,
  ) => {
    const subtreeWidth = computeSubtreeWidth(node);
    const x = leftX + (subtreeWidth - NODE_WIDTH) / 2;
    const y = yByDepth.get(depth) ?? depth * (NODE_BASE_HEIGHT + VERTICAL_GAP);

    nodes.push({
      id: node.personId,
      position: { x, y },
      type: 'familyPerson',
      data: {
        node,
        depth,
        hasChildren: node.children.length > 0,
        onSelectPerson: options.onSelectPerson,
        onToggleCollapse: options.onToggleCollapse,
        isCollapsed: options.collapsedIds.has(node.personId),
        isHighlighted: options.highlightedIds?.has(node.personId) ?? false,
      },
    });

    if (parentId) {
      const marriageOrderIdx =
        node.parentMarriageId && parentSpouseOrderByMarriageId
          ? (parentSpouseOrderByMarriageId.get(node.parentMarriageId) ?? 0)
          : 0;
      const strokeColor = node.isLeafInTraditionalView
        ? '#94a3b8'
        : parentHasMultipleMarriages
          ? MARRIAGE_EDGE_COLORS[marriageOrderIdx % MARRIAGE_EDGE_COLORS.length]
          : '#2563eb';

      edges.push({
        animated: false,
        source: parentId,
        type: 'smoothstep',
        target: node.personId,
        id: `${parentId}->${node.personId}`,
        labelBgStyle: { fill: '#ffffff', fillOpacity: 0.94 },
        labelStyle: { fontSize: 10, fill: '#334155', fontWeight: 500 },
        style: {
          strokeWidth: 2,
          stroke: strokeColor,
          strokeDasharray: node.isLeafInTraditionalView ? '5 4' : undefined,
        },
      });
    }

    const children = getVisibleChildren(node);
    if (children.length === 0) return;

    const spouseOrderMap = new Map<string, number>();
    node.spouses.forEach((sp, idx) => {
      spouseOrderMap.set(sp.marriageId, sp.marriageOrder ? sp.marriageOrder - 1 : idx);
    });
    const hasMulti = node.spouses.length > 1;

    const totalChildrenWidth =
      children.reduce((sum, c) => sum + computeSubtreeWidth(c), 0) +
      Math.max(0, children.length - 1) * HORIZONTAL_GAP;

    let cursorX = leftX + (subtreeWidth - totalChildrenWidth) / 2;
    for (const child of children) {
      const cw = computeSubtreeWidth(child);
      placeNode(child, depth + 1, cursorX, node.personId, spouseOrderMap, hasMulti);
      cursorX += cw + HORIZONTAL_GAP;
    }
  };

  let rootCursorX = 0;
  for (const root of roots) {
    const rw = computeSubtreeWidth(root);
    placeNode(root, 0, rootCursorX);
    rootCursorX += rw + HORIZONTAL_GAP * 2;
  }

  // Place unlinked/standalone members as isolated nodes (no edges) next to the main tree
  const unlinked = options.unlinkedMembers ?? [];
  if (unlinked.length > 0) {
    const cols = Math.min(unlinked.length, Math.max(1, Math.ceil(Math.sqrt(unlinked.length))));
    const startX = roots.length > 0 ? rootCursorX + HORIZONTAL_GAP : 0;
    const rowStep = NODE_BASE_HEIGHT + 44;

    unlinked.forEach((m, index) => {
      const col = index % cols;
      const row = Math.floor(index / cols);
      const standaloneNode: TraditionalTreeNode = {
        spouses: [],
        children: [],
        avatarUrl: null,
        commonName: null,
        gender: m.gender,
        motherName: null,
        fullName: m.fullName,
        personId: m.personId,
        birthYear: m.birthYear,
        deathYear: m.deathYear,
        parentMarriageId: null,
        birthOrderInFamily: null,
        recordedChildrenCount: 0,
        unassignedChildrenCount: 0,
        livingStatus: m.livingStatus,
        isLeafInTraditionalView: false,
        verificationStatus: 'CONFIRMED',
        generationIndex: m.generationIndex,
      };

      nodes.push({
        id: m.personId,
        type: 'familyPerson',
        position: {
          y: row * rowStep,
          x: startX + col * (NODE_WIDTH + HORIZONTAL_GAP),
        },
        data: {
          depth: 0,
          hasChildren: false,
          isCollapsed: false,
          node: standaloneNode,
          onSelectPerson: options.onSelectPerson,
          onToggleCollapse: options.onToggleCollapse,
          isHighlighted: options.highlightedIds?.has(m.personId) ?? false,
        },
      });
    });
  }

  return { edges, nodes };
}

/** Collect all node IDs at or below `minDepth` to support default collapsing on large trees. */
export function collectDeepNodeIds(roots: TraditionalTreeNode[], minDepth = 3): Set<string> {
  const result = new Set<string>();
  const walk = (node: TraditionalTreeNode, depth: number) => {
    if (depth >= minDepth && node.children.length > 0) {
      result.add(node.personId);
    }
    for (const child of node.children) {
      walk(child, depth + 1);
    }
  };
  for (const root of roots) {
    walk(root, 0);
  }
  return result;
}
