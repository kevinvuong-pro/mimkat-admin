import type { QueryClient } from '@tanstack/react-query';

export const genealogyKeys = {
  catalogAll: ['genealogies'] as const,
  detailRoot: (genealogyId: string) => ['genealogy', genealogyId] as const,
  info: (genealogyId: string) => ['genealogy', genealogyId, 'info'] as const,
  docCategories: (genealogyId: string) => ['genealogy', genealogyId, 'doc-categories'] as const,
  person: (genealogyId: string, personId: null | string) =>
    ['genealogy', genealogyId, 'person', personId] as const,
  members: (genealogyId: string, params?: Record<string, unknown>) =>
    ['genealogy', genealogyId, 'members', params ?? {}] as const,
  persons: (genealogyId: string, params?: Record<string, unknown>) =>
    ['genealogy', genealogyId, 'persons', params ?? {}] as const,
  documents: (genealogyId: string, params?: Record<string, unknown>) =>
    ['genealogy', genealogyId, 'documents', params ?? {}] as const,
  proposals: (genealogyId: string, params?: Record<string, unknown>) =>
    ['genealogy', genealogyId, 'proposals', params ?? {}] as const,
  milestones: (genealogyId: string, params?: Record<string, unknown>) =>
    ['genealogy', genealogyId, 'milestones', params ?? {}] as const,
  graph: (
    genealogyId: string,
    params?: { depth?: number; limit?: number; focusPersonId?: null | string },
  ) => ['genealogy', genealogyId, 'graph', params ?? {}] as const,
};

/**
 * Invalidates both the scoped genealogy detail cache AND top-level catalog/dashboard caches
 * so member counts, person counts, ownership, and names never go stale across routes.
 */
export async function invalidateGenealogyScope(
  queryClient: QueryClient,
  genealogyId?: string,
): Promise<void> {
  await Promise.all([
    genealogyId
      ? queryClient.invalidateQueries({ queryKey: genealogyKeys.detailRoot(genealogyId) })
      : Promise.resolve(),
    queryClient.invalidateQueries({ queryKey: genealogyKeys.catalogAll }),
  ]);
}
