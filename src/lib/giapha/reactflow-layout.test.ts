import { it, vi, expect, describe } from 'vitest';

import type { TraditionalTreeNode } from '@/types/giapha';
import { collectDeepNodeIds, buildPatrilinealFlowGraph } from '@/lib/giapha/reactflow-layout';

const makeTreeNode = (
  personId: string,
  fullName: string,
  extra?: Partial<TraditionalTreeNode>,
): TraditionalTreeNode => ({
  fullName,
  personId,
  spouses: [],
  children: [],
  branchId: 'b1',
  gender: 'MALE',
  avatarUrl: null,
  birthYear: 1960,
  deathYear: null,
  branchRole: null,
  commonName: null,
  motherName: null,
  generationIndex: 1,
  birthOrderInFamily: 1,
  livingStatus: 'ALIVE',
  parentMarriageId: null,
  branchName: 'Chi Trưởng',
  recordedChildrenCount: 0,
  unassignedChildrenCount: 0,
  isLeafInTraditionalView: false,
  verificationStatus: 'CONFIRMED',
  ...extra,
});

describe('Patrilineal React Flow Tree Layout', () => {
  const daughter = makeTreeNode('c-daughter', 'Nguyễn Thị Mai', {
    gender: 'FEMALE',
    generationIndex: 2,
    recordedChildrenCount: 2,
    motherName: 'Trần Thị Lan',
    isLeafInTraditionalView: true,
  });
  const grandson = makeTreeNode('gc-1', 'Nguyễn Gia Huy', {
    generationIndex: 3,
  });
  const son = makeTreeNode('c-son', 'Nguyễn Minh Quân', {
    generationIndex: 2,
    children: [grandson],
    recordedChildrenCount: 1,
    motherName: 'Trần Thị Lan',
  });
  const root = makeTreeNode('root-1', 'Nguyễn Văn Minh', {
    generationIndex: 1,
    recordedChildrenCount: 2,
    children: [son, daughter],
  });

  it('lays out generations top-to-bottom without horizontal overlap and labels mother on edges', () => {
    const { edges, nodes } = buildPatrilinealFlowGraph([root], {
      collapsedIds: new Set(),
      onSelectPerson: vi.fn(),
      onToggleCollapse: vi.fn(),
    });

    expect(nodes).toHaveLength(4);
    expect(edges).toHaveLength(3);

    const rootNode = nodes.find((n) => n.id === 'root-1')!;
    const sonNode = nodes.find((n) => n.id === 'c-son')!;
    const daughterNode = nodes.find((n) => n.id === 'c-daughter')!;
    const grandsonNode = nodes.find((n) => n.id === 'gc-1')!;

    // Generational Y strictly increases per depth
    expect(rootNode.position.y).toBeLessThan(sonNode.position.y);
    expect(sonNode.position.y).toBe(daughterNode.position.y);
    expect(sonNode.position.y).toBeLessThan(grandsonNode.position.y);

    // Sibling nodes do not overlap horizontally (NODE_WIDTH = 284)
    expect(Math.abs(daughterNode.position.x - sonNode.position.x)).toBeGreaterThanOrEqual(284);

    // Edge to daughter is dashed; single-marriage trees omit redundant mother edge label
    const daughterEdge = edges.find((e) => e.target === 'c-daughter')!;
    expect(daughterEdge.label).toBeUndefined();
    expect(daughterEdge.style?.strokeDasharray).toBe('5 4');
  });

  it('hides descendant subtrees when a node is collapsed and collects deep nodes', () => {
    const deep = collectDeepNodeIds([root], 1);
    expect(deep.has('c-son')).toBe(true);
    expect(deep.has('c-daughter')).toBe(false); // leaf with 0 visual children

    const { edges, nodes } = buildPatrilinealFlowGraph([root], {
      onSelectPerson: vi.fn(),
      onToggleCollapse: vi.fn(),
      collapsedIds: new Set(['c-son']),
    });

    expect(nodes.map((n) => n.id)).toEqual(['root-1', 'c-son', 'c-daughter']);
    expect(edges).toHaveLength(2);
  });
});
