'use client';

import {
  Handle,
  MiniMap,
  Controls,
  Position,
  ReactFlow,
  Background,
  type NodeProps,
  BackgroundVariant,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { useMemo, useState, useCallback } from 'react';
import { Plus, User, Heart, ChevronDown, ChevronRight, AlertTriangle } from 'lucide-react';

import {
  formatPersonLifespan,
  getMarriageStatusLabel,
  toFriendlyVietnameseError,
} from '@/lib/giapha/vn-labels';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { AddMemberSheet } from '@/components/giapha/add-member-sheet';
import { EmptyState, ErrorState } from '@/components/ui/state-display';
import { computeGenealogyUiPermissions } from '@/lib/giapha/tree-helpers';
import { MemberProfileSheet } from '@/components/giapha/member-profile-sheet';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';
import { getGenealogy, getTraditionalTree, listGenealogyPersons } from '@/services/giapha';
import { type FamilyFlowNode, buildPatrilinealFlowGraph } from '@/lib/giapha/reactflow-layout';

function FamilyPersonNodeCard({ data }: NodeProps<FamilyFlowNode>) {
  const { node, hasChildren, isCollapsed, onSelectPerson, onToggleCollapse } = data;
  const lifespan = formatPersonLifespan(node);
  const isDaughterLeaf = node.isLeafInTraditionalView;

  return (
    <div
      className={`bg-card text-card-foreground w-[284px] rounded-xl border p-3 shadow-sm transition-shadow hover:shadow-md ${
        isDaughterLeaf
          ? 'border-muted-foreground/45 bg-muted/35 border-dashed'
          : 'border-l-primary border-primary/35 border-l-4'
      }`}
    >
      <Handle type="target" position={Position.Top} className="!bg-primary/60 !size-2" />

      <div
        tabIndex={0}
        role="button"
        className="cursor-pointer space-y-2"
        onClick={() => onSelectPerson(node)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') onSelectPerson(node);
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <div
              className={`flex size-8 shrink-0 items-center justify-center rounded-full ring-1 ${
                isDaughterLeaf
                  ? 'bg-secondary text-secondary-foreground ring-border'
                  : 'bg-primary/12 text-primary ring-primary/25'
              }`}
            >
              <User className="size-3.5" />
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm leading-tight font-semibold">{node.fullName}</div>
              <div className="text-muted-foreground truncate text-[11px]">{lifespan}</div>
            </div>
          </div>

          {hasChildren && (
            <button
              type="button"
              title={isCollapsed ? 'Mở rộng nhánh con' : 'Thu gọn nhánh con'}
              className="hover:bg-muted flex size-6 shrink-0 items-center justify-center rounded-md border text-xs"
              onClick={(e) => {
                e.stopPropagation();
                onToggleCollapse(node.personId);
              }}
            >
              {isCollapsed ? (
                <ChevronRight className="size-3.5" />
              ) : (
                <ChevronDown className="size-3.5" />
              )}
            </button>
          )}
        </div>

        {(node.motherName || (isDaughterLeaf && node.recordedChildrenCount > 0)) && (
          <div className="flex flex-wrap gap-1">
            {node.motherName && (
              <Badge variant="outline" className="px-1.5 py-0 text-[10px] font-normal">
                Mẹ: {node.motherName}
              </Badge>
            )}
            {isDaughterLeaf && node.recordedChildrenCount > 0 && (
              <Badge variant="secondary" className="px-1.5 py-0 text-[10px] font-medium">
                {node.recordedChildrenCount} con (xem hồ sơ)
              </Badge>
            )}
          </div>
        )}

        {node.spouses.length > 0 && (
          <div className="border-border/70 space-y-1 border-t pt-1.5">
            {node.spouses.map((sp) => (
              <div
                key={sp.marriageId}
                className="bg-muted/60 flex items-center justify-between gap-1.5 rounded-md px-2 py-1 text-[11px]"
              >
                <span className="flex min-w-0 items-center gap-1 truncate">
                  <Heart className="size-3 shrink-0 text-rose-500" />
                  <span className="truncate font-medium">{sp.fullName}</span>
                </span>
                <span className="text-muted-foreground shrink-0 text-[10px]">
                  {sp.childrenIds.length > 0
                    ? `${sp.childrenIds.length} con`
                    : getMarriageStatusLabel(sp.marriageStatus)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <Handle type="source" position={Position.Bottom} className="!bg-primary/60 !size-2" />
    </div>
  );
}

const NODE_TYPES = {
  familyPerson: FamilyPersonNodeCard,
};

export default function GenealogyTreePage() {
  const { id: genealogyId } = useParams<{ id: string }>();

  const [openAddMember, setOpenAddMember] = useState(false);
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(new Set());
  const [profilePersonId, setProfilePersonId] = useState<null | string>(null);

  const genealogyQuery = useQuery({
    enabled: Boolean(genealogyId),
    queryKey: ['genealogy', genealogyId],
    queryFn: () => getGenealogy(genealogyId),
  });
  const treeQuery = useQuery({
    enabled: Boolean(genealogyId),
    queryKey: ['tree', genealogyId],
    queryFn: () => getTraditionalTree(genealogyId),
  });
  const rosterQuery = useQuery({
    enabled: Boolean(genealogyId),
    queryKey: ['genealogy-persons', genealogyId, 'roster'],
    queryFn: () => listGenealogyPersons(genealogyId, { limit: 500 }),
  });

  const handleToggleCollapse = useCallback((personId: string) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(personId)) {
        next.delete(personId);
      } else {
        next.add(personId);
      }
      return next;
    });
  }, []);

  const unlinkedMembers = useMemo(
    () => treeQuery.data?.unlinkedMembers ?? [],
    [treeQuery.data?.unlinkedMembers],
  );

  const permissions = useCurrentUserStore((s) => s.currentUser?.permissions) ?? [];
  const genealogy = genealogyQuery.data;
  const { isAdmin } = computeGenealogyUiPermissions(permissions, genealogy?.myMembership?.role);

  const treeRoots = treeQuery.data?.roots;
  const roster = rosterQuery.data?.items ?? [];

  const flowGraph = useMemo(() => {
    if (!treeRoots?.length && unlinkedMembers.length === 0) {
      return { edges: [], nodes: [] };
    }
    return buildPatrilinealFlowGraph(treeRoots ?? [], {
      collapsedIds,
      unlinkedMembers,
      onToggleCollapse: handleToggleCollapse,
      onSelectPerson: (node) => setProfilePersonId(node.personId),
    });
  }, [treeRoots, unlinkedMembers, collapsedIds, handleToggleCollapse]);

  return (
    <div data-viewport-fit="true" className="flex min-h-0 flex-1 flex-col gap-3">
      <PageHeader
        title={genealogy?.name ?? 'Cây gia phả'}
        actions={
          isAdmin ? (
            <Button size="sm" onClick={() => setOpenAddMember(true)}>
              <Plus className="size-4" />
              Thêm thành viên
            </Button>
          ) : undefined
        }
        description={
          isAdmin
            ? 'Nhấn vào từng thành viên để xem chi tiết, chỉnh sửa hoặc quản lý quan hệ gia đình.'
            : 'Nhấn vào từng thành viên để xem chi tiết hoặc gửi đề xuất chỉnh sửa lên Quản trị viên gia phả.'
        }
      />

      {/* Unlinked members warning */}
      {unlinkedMembers.length > 0 && (
        <div className="flex flex-col gap-2 rounded-xl border border-amber-500/45 bg-amber-500/10 p-3 text-xs text-amber-950 dark:text-amber-200">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="size-4 shrink-0 text-amber-600" />
            Có {unlinkedMembers.length} thành viên chưa được nối vào cây chính (nhấn vào tên để kiểm
            tra và gắn quan hệ cha/mẹ hoặc vợ/chồng):
          </div>
          <div className="flex flex-wrap gap-1.5">
            {unlinkedMembers.map((m) => (
              <button
                type="button"
                key={m.personId}
                onClick={() => setProfilePersonId(m.personId)}
                className="bg-background/80 hover:bg-background rounded-md border border-amber-500/40 px-2 py-1 font-medium transition-colors"
              >
                {m.fullName}
              </button>
            ))}
          </div>
        </div>
      )}

      {treeQuery.isLoading || genealogyQuery.isLoading ? (
        <div className="text-muted-foreground rounded-xl border p-10 text-center text-sm">
          Đang dựng cây gia phả...
        </div>
      ) : treeQuery.isError || genealogyQuery.isError ? (
        <ErrorState
          retryLabel="Thử tải lại"
          title="Không thể tải cây gia phả"
          onRetry={() => {
            void genealogyQuery.refetch();
            void treeQuery.refetch();
          }}
          description={toFriendlyVietnameseError(
            treeQuery.error ?? genealogyQuery.error,
            'Bạn chưa có quyền xem hoặc không thể kết nối dữ liệu cây gia phả.',
          )}
        />
      ) : flowGraph.nodes.length === 0 ? (
        <EmptyState
          title="Chưa có thành viên trên cây gia phả"
          description={
            isAdmin
              ? 'Hãy bấm "Thêm thành viên" để bắt đầu tạo hồ sơ và dựng cây gia phả.'
              : 'Quản trị viên chưa cập nhật dữ liệu thành viên cho gia phả này.'
          }
          action={
            isAdmin ? (
              <Button size="sm" onClick={() => setOpenAddMember(true)}>
                <Plus className="size-4" />
                Thêm thành viên đầu tiên
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="bg-background relative min-h-[500px] w-full flex-1 overflow-hidden rounded-xl border shadow-xs">
          <ReactFlow
            fitView
            maxZoom={1.8}
            minZoom={0.15}
            nodesDraggable={false}
            nodeTypes={NODE_TYPES}
            edges={flowGraph.edges}
            nodes={flowGraph.nodes}
            nodesConnectable={false}
            fitViewOptions={{ maxZoom: 1, padding: 0.2 }}
          >
            <Background gap={18} size={1} variant={BackgroundVariant.Dots} />
            <Controls showInteractive={false} />
            <MiniMap
              pannable
              zoomable
              style={{ height: 90, width: 140 }}
              nodeColor={(n) =>
                (n.data as FamilyFlowNode['data'])?.node?.isLeafInTraditionalView
                  ? '#cbd5e1'
                  : '#3b82f6'
              }
            />
          </ReactFlow>

          {/* Compact legend & summary */}
          <div className="bg-card/92 text-muted-foreground pointer-events-none absolute top-3 left-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border px-3 py-1.5 text-[11px] backdrop-blur-sm">
            <span className="text-foreground font-semibold">
              Tổng: {treeQuery.data?.totalPersons ?? 0} thành viên
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="bg-primary inline-block h-2.5 w-1.5 rounded-xs" />
              Họ nội
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="border-muted-foreground inline-block h-2.5 w-3 rounded-xs border border-dashed" />
              Con gái (xem con trong hồ sơ)
            </span>
          </div>
        </div>
      )}

      <MemberProfileSheet
        roster={roster}
        isAdmin={isAdmin}
        genealogyId={genealogyId}
        personId={profilePersonId}
        onSelectPerson={setProfilePersonId}
        onClose={() => setProfilePersonId(null)}
      />

      {isAdmin && (
        <AddMemberSheet
          open={openAddMember}
          genealogyId={genealogyId}
          onOpenChange={setOpenAddMember}
          onAdded={(newPersonId) => setProfilePersonId(newPersonId)}
        />
      )}
    </div>
  );
}
