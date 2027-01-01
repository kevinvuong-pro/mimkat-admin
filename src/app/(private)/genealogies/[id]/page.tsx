'use client';

import { toast } from 'sonner';
import { useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import { GitFork, UserPlus } from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { PageHeader } from '@/components/ui/page-header';
import { getErrorMessage } from '@/lib/api/error-handler';
import type { MarriageItem, PersonRecord } from '@/types/genealogy';
import { GenealogyTree } from '@/components/genealogy/genealogy-tree';
import { EmptyState, ErrorState } from '@/components/ui/state-display';
import { PersonFormSheet } from '@/components/genealogy/person-form-sheet';
import { PersonDetailSheet } from '@/components/genealogy/person-detail-sheet';
import { GENEALOGY_ROLE_LABELS } from '@/components/genealogy/genealogy-labels';
import { genealogyKeys, invalidateGenealogyScope } from '@/lib/genealogy/query-keys';
import { SpouseSheet, ParentChildSheet } from '@/components/genealogy/relationship-sheets';
import { getGenealogyById, getGenealogyGraph, getLineageHighlight } from '@/services/genealogy';
import { GenealogyNavTabs, GenealogyAccessDenied } from '@/components/genealogy/genealogy-nav-tabs';

export default function GenealogyDetailPage() {
  const params = useParams<{ id: string }>();

  const queryClient = useQueryClient();

  const [detailOpen, setDetailOpen] = useState(false);
  const [highlight, setHighlight] = useState<null | {
    personId: string;
    ancestorIds: string[];
    descendantIds: string[];
  }>(null);
  const [relTarget, setRelTarget] = useState<null | {
    id: string;
    name: string;
    direction: 'child' | 'parent';
  }>(null);
  const [spouseTarget, setSpouseTarget] = useState<null | {
    id: string;
    name: string;
    marriage?: MarriageItem;
  }>(null);
  const [personFormOpen, setPersonFormOpen] = useState(false);
  const [treeViewMode, setTreeViewMode] = useState<'list' | 'tree'>('tree');
  const [focusedPersonId, setFocusedPersonId] = useState<null | string>(null);
  const [editingPerson, setEditingPerson] = useState<null | PersonRecord>(null);
  const [selectedPersonId, setSelectedPersonId] = useState<null | string>(null);

  const genealogyId = params.id;

  const infoQuery = useQuery({
    enabled: Boolean(genealogyId),
    queryKey: genealogyKeys.info(genealogyId),
    queryFn: () => getGenealogyById(genealogyId),
  });

  const graphQuery = useQuery({
    enabled: Boolean(genealogyId),
    queryKey: genealogyKeys.graph(genealogyId, { limit: 500, focusPersonId: focusedPersonId }),
    queryFn: () =>
      getGenealogyGraph(genealogyId, {
        limit: 500,
        depth: focusedPersonId ? 6 : undefined,
        focusPersonId: focusedPersonId ?? undefined,
      }),
  });

  const info = infoQuery.data;
  const isAdmin = info?.myRole === 'OWNER' || info?.myRole === 'ADMIN';

  const relExistingIds = useMemo(() => {
    if (!relTarget || !graphQuery.data) return { childIds: [], parentIds: [] };
    const childIds: string[] = [];
    const parentIds: string[] = [];
    for (const edge of graphQuery.data.edges) {
      if (edge.kind !== 'PARENT_CHILD') continue;
      if (edge.source === relTarget.id) childIds.push(edge.target);
      if (edge.target === relTarget.id) parentIds.push(edge.source);
    }
    return { childIds, parentIds };
  }, [graphQuery.data, relTarget]);

  const handleHighlightLineage = async (personId: string) => {
    try {
      const res = await getLineageHighlight(genealogyId, personId);
      setHighlight(res);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể tải đường dẫn trực hệ'));
    }
  };

  const refreshAll = () => {
    setHighlight(null);
    void invalidateGenealogyScope(queryClient, genealogyId);
  };

  if (infoQuery.isLoading || graphQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-16 w-full rounded-2xl" />
        <Skeleton className="h-[520px] w-full rounded-2xl" />
      </div>
    );
  }

  if (infoQuery.isError || !info) {
    return <GenealogyAccessDenied error={infoQuery.error} />;
  }

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <PageHeader
        title={info.name}
        icon={<GitFork className="size-5" />}
        description={`${GENEALOGY_ROLE_LABELS[info.myRole]} • ${info.counts.persons} thành viên • ${info.counts.members} tài khoản`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              onClick={() => {
                setEditingPerson(null);
                setPersonFormOpen(true);
              }}
            >
              <UserPlus className="mr-1.5 size-4" />
              {isAdmin ? 'Thêm thành viên' : 'Đề xuất thành viên'}
            </Button>
          </div>
        }
      />

      <GenealogyNavTabs info={info} active="tree" genealogyId={genealogyId} />

      {graphQuery.isError ? (
        <ErrorState
          retryLabel="Thử lại"
          title="Không thể tải sơ đồ cây gia phả"
          onRetry={() => void graphQuery.refetch()}
          description={getErrorMessage(
            graphQuery.error,
            'Đã xảy ra lỗi khi tải dữ liệu cây gia phả.',
          )}
        />
      ) : graphQuery.data && graphQuery.data.nodes.length > 0 ? (
        <GenealogyTree
          highlight={highlight}
          graph={graphQuery.data}
          focusedPersonId={focusedPersonId}
          onFocusSubtree={setFocusedPersonId}
          selectedPersonId={selectedPersonId}
          onClearHighlight={() => setHighlight(null)}
          onSelectPerson={(id) => {
            setSelectedPersonId(id);
            setDetailOpen(true);
          }}
          onViewModeChange={(mode) => {
            setTreeViewMode(mode);
            if (mode === 'list') setHighlight(null);
          }}
        />
      ) : (
        <Card>
          <EmptyState
            icon={<GitFork className="size-5" />}
            title="Cây gia phả chưa có thành viên nào"
            description={
              isAdmin
                ? 'Nhấn "Thêm thành viên" để bắt đầu xây dựng cây gia phả cho dòng họ.'
                : 'Bạn có thể gửi đề xuất thêm thành viên đầu tiên cho cây gia phả.'
            }
            action={
              <Button
                size="sm"
                onClick={() => {
                  setEditingPerson(null);
                  setPersonFormOpen(true);
                }}
              >
                <UserPlus className="mr-1.5 size-4" />
                {isAdmin ? 'Thêm thành viên' : 'Đề xuất thành viên'}
              </Button>
            }
          />
        </Card>
      )}

      <PersonDetailSheet
        isAdmin={isAdmin}
        open={detailOpen}
        onChanged={refreshAll}
        genealogyId={genealogyId}
        personId={selectedPersonId}
        onOpenChange={setDetailOpen}
        onAddSpouse={(id, name) => setSpouseTarget({ id, name })}
        onAddChild={(id, name) => setRelTarget({ id, name, direction: 'child' })}
        onAddParent={(id, name) => setRelTarget({ id, name, direction: 'parent' })}
        onEditSpouse={(id, name, marriage) => setSpouseTarget({ id, name, marriage })}
        onSelectPerson={(id) => {
          setSelectedPersonId(id);
          setDetailOpen(true);
        }}
        onEdit={(person) => {
          setEditingPerson(person);
          setPersonFormOpen(true);
        }}
        onHighlightLineage={
          treeViewMode === 'tree' ? (id) => void handleHighlightLineage(id) : undefined
        }
        onDeleted={(deletedId) => {
          setSelectedPersonId((prev) => (prev === deletedId ? null : prev));
          setFocusedPersonId((prev) => (prev === deletedId ? null : prev));
        }}
      />

      <PersonFormSheet
        isAdmin={isAdmin}
        onSaved={refreshAll}
        open={personFormOpen}
        initial={editingPerson}
        genealogyId={genealogyId}
        onOpenChange={setPersonFormOpen}
      />

      {spouseTarget ? (
        <SpouseSheet
          isAdmin={isAdmin}
          onSaved={refreshAll}
          genealogyId={genealogyId}
          personId={spouseTarget.id}
          open={Boolean(spouseTarget)}
          personName={spouseTarget.name}
          edges={graphQuery.data?.edges ?? []}
          initialMarriage={spouseTarget.marriage}
          availablePersons={graphQuery.data?.nodes ?? []}
          onOpenChange={(v) => !v && setSpouseTarget(null)}
        />
      ) : null}

      {relTarget ? (
        <ParentChildSheet
          isAdmin={isAdmin}
          onSaved={refreshAll}
          personId={relTarget.id}
          genealogyId={genealogyId}
          open={Boolean(relTarget)}
          personName={relTarget.name}
          direction={relTarget.direction}
          edges={graphQuery.data?.edges ?? []}
          existingChildIds={relExistingIds.childIds}
          existingParentIds={relExistingIds.parentIds}
          onOpenChange={(v) => !v && setRelTarget(null)}
          availablePersons={graphQuery.data?.nodes ?? []}
        />
      ) : null}
    </div>
  );
}
