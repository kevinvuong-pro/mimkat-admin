import { it, expect, describe } from 'vitest';

import {
  computeGenerations,
  computeTreePositions,
  computeCollapsedHiddenIds,
  computeDefaultCollapsedFemaleIds,
} from './tree-layout';
import type { GraphPersonNode, GenealogyGraphData } from '@/types/genealogy';

function makeNode(id: string, fullName: string, parentCount = 0, childCount = 0): GraphPersonNode {
  return {
    id,
    age: 40,
    fullName,
    childCount,
    version: 1,
    notes: null,
    parentCount,
    avatar: null,
    birthDay: null,
    deathDay: null,
    gender: 'MALE',
    spouseCount: 0,
    biography: null,
    birthYear: 1980,
    deathYear: null,
    birthMonth: null,
    birthPlace: null,
    deathMonth: null,
    deathPlace: null,
    genealogyId: 'g1',
    isDeceased: false,
    birthIsLunar: false,
    deathIsLunar: false,
    externalSpouses: [],
    isRoot: parentCount === 0,
    birthDatePrecision: 'YEAR',
    deathDatePrecision: 'UNKNOWN',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
}

describe('genealogy tree-layout engine', () => {
  it('aligns married-in rootless spouses to their partner generation instead of Generation 1', () => {
    const ancestor = makeNode('p1', 'Cụ Tổ', 0, 1);
    const son = makeNode('p2', 'Con Trai', 1, 1);
    const daughterInLaw = makeNode('p3', 'Con Dâu (ngoài họ)', 0, 1);
    const grandchild = makeNode('p4', 'Cháu Nội', 2, 0);

    const graph: GenealogyGraphData = {
      hasMore: false,
      totalPersons: 4,
      roots: ['p1', 'p3'],
      nodes: [ancestor, son, daughterInLaw, grandchild],
      edges: [
        { id: 'pc-1', source: 'p1', target: 'p2', kind: 'PARENT_CHILD' },
        { id: 'm-1', source: 'p2', target: 'p3', kind: 'MARRIAGE' },
        { id: 'pc-2', source: 'p2', target: 'p4', kind: 'PARENT_CHILD' },
        { id: 'pc-3', source: 'p3', target: 'p4', kind: 'PARENT_CHILD' },
      ],
    };

    const gen = computeGenerations(graph);
    expect(gen.get('p1')).toBe(1);
    expect(gen.get('p2')).toBe(2);
    expect(gen.get('p3')).toBe(2);
    expect(gen.get('p4')).toBe(3);

    const positions = computeTreePositions(graph.nodes, graph.edges, gen);
    // Married-in spouse sits on the exact same vertical rank (y) as their partner
    expect(positions.get('p3')?.y).toBe(positions.get('p2')?.y);
    expect((positions.get('p4')?.y ?? 0) > (positions.get('p2')?.y ?? 0)).toBe(true);
  });

  it('computes hidden descendant nodes when a branch is collapsed', () => {
    const edges: GenealogyGraphData['edges'] = [
      { id: 'e1', target: 'c1', source: 'root', kind: 'PARENT_CHILD' },
      { id: 'e2', source: 'c1', target: 'gc1', kind: 'PARENT_CHILD' },
      { id: 'e3', target: 'c2', source: 'root', kind: 'PARENT_CHILD' },
    ];

    const hidden = computeCollapsedHiddenIds(edges, new Set(['c1']));
    expect(hidden.has('gc1')).toBe(true);
    expect(hidden.has('c1')).toBe(false);
    expect(hidden.has('c2')).toBe(false);
  });

  it('keeps a child visible when only one of two parents is collapsed', () => {
    const edges: GenealogyGraphData['edges'] = [
      { id: 'e1', target: 'child', source: 'father', kind: 'PARENT_CHILD' },
      { id: 'e2', target: 'child', source: 'mother', kind: 'PARENT_CHILD' },
      { id: 'e3', source: 'child', kind: 'PARENT_CHILD', target: 'grandchild' },
      { id: 'e4', source: 'mother', kind: 'PARENT_CHILD', target: 'onlyMotherChild' },
    ];

    const hidden = computeCollapsedHiddenIds(edges, new Set(['mother']));
    expect(hidden.has('child')).toBe(false);
    expect(hidden.has('grandchild')).toBe(false);
    expect(hidden.has('onlyMotherChild')).toBe(true);
  });

  it('collapses female lineage daughters with children by default, leaving root and married-in wives expanded', () => {
    const rootWife: GraphPersonNode = { ...makeNode('rw', 'Cụ Bà', 0, 1), gender: 'FEMALE' };
    const daughter: GraphPersonNode = { ...makeNode('d1', 'Con Gái', 1, 1), gender: 'FEMALE' };
    const childlessDaughter: GraphPersonNode = {
      ...makeNode('d2', 'Con Gái Út', 1, 0),
      gender: 'FEMALE',
    };
    const marriedInWife: GraphPersonNode = {
      ...makeNode('w1', 'Con Dâu', 0, 1),
      gender: 'FEMALE',
    };
    const son = makeNode('s1', 'Con Trai', 1, 1);

    const graph: GenealogyGraphData = {
      hasMore: false,
      totalPersons: 5,
      roots: ['rw', 'w1'],
      nodes: [rootWife, daughter, childlessDaughter, marriedInWife, son],
      edges: [
        { id: 'e1', source: 'rw', target: 'd1', kind: 'PARENT_CHILD' },
        { id: 'e2', source: 'rw', target: 'd2', kind: 'PARENT_CHILD' },
        { id: 'e3', source: 'rw', target: 's1', kind: 'PARENT_CHILD' },
        { id: 'e4', source: 'd1', target: 'gc1', kind: 'PARENT_CHILD' },
        { id: 'e5', source: 's1', target: 'gc2', kind: 'PARENT_CHILD' },
        { id: 'e6', source: 'w1', target: 'gc2', kind: 'PARENT_CHILD' },
      ],
    };

    const collapsed = computeDefaultCollapsedFemaleIds(graph);
    expect([...collapsed]).toEqual(['d1']);
  });

  it('handles disconnected nodes and multiple married-in spouses without overlapping positions', () => {
    const root = makeNode('r1', 'Cụ Tổ', 0, 1);
    const son = makeNode('s1', 'Con Trai', 1, 0);
    const spouse1 = { ...makeNode('sp1', 'Vợ 1', 0, 0), gender: 'FEMALE' as const };
    const spouse2 = { ...makeNode('sp2', 'Vợ 2', 0, 0), gender: 'FEMALE' as const };
    const disconnected = makeNode('iso1', 'Người Chưa Liên Kết', 0, 0);

    const graph: GenealogyGraphData = {
      hasMore: false,
      totalPersons: 5,
      roots: ['r1', 'sp1', 'sp2', 'iso1'],
      nodes: [root, son, spouse1, spouse2, disconnected],
      edges: [
        { id: 'pc-1', source: 'r1', target: 's1', kind: 'PARENT_CHILD' },
        { id: 'm-1', source: 's1', target: 'sp1', kind: 'MARRIAGE' },
        { id: 'm-2', source: 's1', target: 'sp2', kind: 'MARRIAGE' },
      ],
    };

    const gen = computeGenerations(graph);
    expect(gen.get('r1')).toBe(1);
    expect(gen.get('s1')).toBe(2);
    expect(gen.get('sp1')).toBe(2);
    expect(gen.get('sp2')).toBe(2);
    expect(gen.get('iso1')).toBe(1);

    const positions = computeTreePositions(graph.nodes, graph.edges, gen);
    expect(positions.get('sp1')?.y).toBe(positions.get('s1')?.y);
    expect(positions.get('sp2')?.y).toBe(positions.get('s1')?.y);
    expect(positions.get('sp1')?.x).not.toBe(positions.get('sp2')?.x);
    expect(positions.has('iso1')).toBe(true);
  });

  it('computes valid 4-generation layout matching seeded multi-branch and adopted-child scenario', () => {
    const nodes: GraphPersonNode[] = [
      makeNode('g1-ong', 'Nguyễn Đức Tổ', 0, 2),
      { ...makeNode('g1-ba', 'Lê Thị Hiền', 0, 2), gender: 'FEMALE' },
      makeNode('g2-nam', 'Nguyễn Đức Nam', 2, 3),
      { ...makeNode('g2-lan', 'Nguyễn Thị Lan', 2, 1), gender: 'FEMALE' },
      makeNode('g3-minh', 'Nguyễn Đức Minh', 1, 1),
      makeNode('g3-cuong', 'Nguyễn Đức Cường', 1, 0),
      { ...makeNode('g3-hoa', 'Nguyễn Thị Hoa', 1, 0), gender: 'FEMALE' },
      { ...makeNode('g3-mai', 'Phạm Thị Mai', 1, 0), gender: 'FEMALE' },
      makeNode('g4-bao', 'Nguyễn Đức Bảo', 1, 0),
      makeNode('indep', 'Nguyễn Văn Khải', 0, 0),
    ];

    const graph: GenealogyGraphData = {
      nodes,
      hasMore: false,
      totalPersons: nodes.length,
      roots: ['g1-ong', 'g1-ba', 'indep'],
      edges: [
        { id: 'm1', target: 'g1-ba', kind: 'MARRIAGE', source: 'g1-ong', status: 'WIDOWED' },
        { id: 'pc1', source: 'g1-ong', target: 'g2-nam', type: 'BIOLOGICAL', kind: 'PARENT_CHILD' },
        { id: 'pc2', source: 'g1-ba', target: 'g2-nam', type: 'BIOLOGICAL', kind: 'PARENT_CHILD' },
        { id: 'pc3', source: 'g1-ong', target: 'g2-lan', type: 'BIOLOGICAL', kind: 'PARENT_CHILD' },
        { id: 'pc4', source: 'g1-ba', target: 'g2-lan', type: 'BIOLOGICAL', kind: 'PARENT_CHILD' },
        {
          id: 'pc5',
          source: 'g2-nam',
          target: 'g3-minh',
          type: 'BIOLOGICAL',
          kind: 'PARENT_CHILD',
        },
        {
          id: 'pc6',
          source: 'g2-nam',
          target: 'g3-cuong',
          type: 'BIOLOGICAL',
          kind: 'PARENT_CHILD',
        },
        { id: 'pc7', type: 'ADOPTED', source: 'g2-nam', target: 'g3-hoa', kind: 'PARENT_CHILD' },
        { id: 'pc8', source: 'g2-lan', target: 'g3-mai', type: 'BIOLOGICAL', kind: 'PARENT_CHILD' },
        {
          id: 'pc9',
          target: 'g4-bao',
          source: 'g3-minh',
          type: 'BIOLOGICAL',
          kind: 'PARENT_CHILD',
        },
      ],
    };

    const gen = computeGenerations(graph);
    expect(gen.get('g1-ong')).toBe(1);
    expect(gen.get('g1-ba')).toBe(1);
    expect(gen.get('g2-nam')).toBe(2);
    expect(gen.get('g2-lan')).toBe(2);
    expect(gen.get('g3-minh')).toBe(3);
    expect(gen.get('g3-hoa')).toBe(3);
    expect(gen.get('g3-mai')).toBe(3);
    expect(gen.get('g4-bao')).toBe(4);
    expect(gen.get('indep')).toBe(1);

    const positions = computeTreePositions(nodes, graph.edges, gen);
    expect(positions.size).toBe(nodes.length);
    for (const node of nodes) {
      const pos = positions.get(node.id);
      expect(pos).toBeDefined();
      expect(Number.isFinite(pos!.x)).toBe(true);
      expect(Number.isFinite(pos!.y)).toBe(true);
    }
    expect(positions.get('g1-ong')?.y).toBe(positions.get('g1-ba')?.y);
    expect((positions.get('g4-bao')?.y ?? 0) > (positions.get('g3-minh')?.y ?? 0)).toBe(true);
  });
});
