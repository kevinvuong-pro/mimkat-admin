import { it, expect, describe } from 'vitest';

import type { GraphEdge, GraphPersonNode } from '@/types/genealogy';
import { filterPersonsByQuery, computeRelatedExclusions } from './relationship-candidates';

describe('computeRelatedExclusions', () => {
  const edges: GraphEdge[] = [
    { id: 'pc-1', source: 'gp', target: 'dad', type: 'BIOLOGICAL', kind: 'PARENT_CHILD' },
    { id: 'pc-2', target: 'me', source: 'dad', type: 'BIOLOGICAL', kind: 'PARENT_CHILD' },
    { id: 'pc-3', target: 'me', source: 'mom', type: 'BIOLOGICAL', kind: 'PARENT_CHILD' },
    { id: 'pc-4', target: 'me', type: 'STEP', source: 'step', kind: 'PARENT_CHILD' },
    { id: 'pc-5', source: 'me', target: 'kid', type: 'BIOLOGICAL', kind: 'PARENT_CHILD' },
    { id: 'pc-6', source: 'kid', target: 'grandkid', type: 'BIOLOGICAL', kind: 'PARENT_CHILD' },
    { id: 'm-1', source: 'me', kind: 'MARRIAGE', status: 'CURRENT', target: 'spouse-cur' },
    { id: 'm-2', target: 'me', kind: 'MARRIAGE', status: 'DIVORCED', source: 'spouse-old' },
  ];

  it('computes ancestors, descendants, spouses, and biological parent count accurately', () => {
    const res = computeRelatedExclusions('me', edges);

    expect([...res.ancestorIds].sort()).toEqual(['dad', 'gp', 'mom', 'step']);
    expect([...res.descendantIds].sort()).toEqual(['grandkid', 'kid']);
    expect([...res.existingParentIds].sort()).toEqual(['dad', 'mom', 'step']);
    expect([...res.existingChildIds]).toEqual(['kid']);
    expect([...res.spouseIds].sort()).toEqual(['spouse-cur', 'spouse-old']);
    expect([...res.activeSpouseIds]).toEqual(['spouse-cur']);
    expect(res.biologicalParentCount).toBe(2);
  });
});

describe('filterPersonsByQuery', () => {
  const persons = [
    { id: '1', birthYear: 1965, fullName: 'Nguyễn Văn An' },
    { id: '2', birthYear: 1990, fullName: 'Trần Thị Bình' },
    { id: '3', birthYear: null, fullName: 'Lê Minh' },
  ] as unknown as GraphPersonNode[];

  it('returns all persons when query is blank', () => {
    expect(filterPersonsByQuery(persons, '   ')).toHaveLength(3);
  });

  it('matches by full name (case-insensitive) and birth year', () => {
    expect(filterPersonsByQuery(persons, 'bình').map((p) => p.id)).toEqual(['2']);
    expect(filterPersonsByQuery(persons, '1965').map((p) => p.id)).toEqual(['1']);
    expect(filterPersonsByQuery(persons, 'không có')).toEqual([]);
  });
});
