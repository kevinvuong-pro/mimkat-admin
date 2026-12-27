'use client';

import {
  Handle,
  MiniMap,
  Position,
  ReactFlow,
  Background,
  type NodeProps,
  BackgroundVariant,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { useMemo, useState, useCallback } from 'react';
import { User, Heart, Scale, GitFork, ArrowLeft, ChevronDown, ChevronRight } from 'lucide-react';

import {
  Dialog,
  DialogTitle,
  DialogHeader,
  DialogContent,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  formatPersonLifespan,
  getVerificationLabel,
  getMarriageStatusLabel,
  toFriendlyVietnameseError,
} from '@/lib/giapha/vn-labels';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import type { TraditionalTreeNode } from '@/types/giapha';
import { getGenealogy, getTraditionalTree } from '@/services/giapha';
import { EmptyState, ErrorState } from '@/components/ui/state-display';
import { computeGenealogyUiPermissions } from '@/lib/giapha/tree-helpers';
import { MemberProfileSheet } from '@/components/giapha/member-profile-sheet';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';
import { type FamilyFlowNode, buildPatrilinealFlowGraph } from '@/lib/giapha/reactflow-layout';

function FamilyPersonNodeCard({ data }: NodeProps<FamilyFlowNode>) {
  const { node, hasChildren, isCollapsed, isHighlighted, onSelectPerson, onToggleCollapse } = data;
  const lifespan = formatPersonLifespan(node);
  const isDaughterLeaf = node.isLeafInTraditionalView;

  return (
    <div
      className={`bg-card text-card-foreground w-[284px] rounded-xl border p-3 shadow-sm transition-shadow hover:shadow-md ${
        isHighlighted
          ? 'border-amber-500 ring-2 ring-amber-400/60'
          : isDaughterLeaf
            ? 'border-muted-foreground/40 bg-muted/40 border-dashed'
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
              className={`flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold ring-1 ${
                isDaughterLeaf
                  ? 'bg-secondary text-secondary-foreground ring-border'
                  : 'bg-primary/12 text-primary ring-primary/25'
              }`}
            >
              {node.generationIndex ? `Đ${node.generationIndex}` : <User className="size-3.5" />}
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

export default function TraditionalTreePage() {
  const { id: genealogyId } = useParams<{ id: string }>();

  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(new Set());
  const [profilePersonId, setProfilePersonId] = useState<null | string>(null);
  const [selectedNode, setSelectedNode] = useState<null | TraditionalTreeNode>(null);

  const genealogyQuery = useQuery({
    queryKey: ['genealogy', genealogyId],
    queryFn: () => getGenealogy(genealogyId),
  });
  const treeQuery = useQuery({
    queryKey: ['tree', genealogyId],
    queryFn: () => getTraditionalTree(genealogyId),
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

  const permissions = useCurrentUserStore((s) => s.currentUser?.permissions) ?? [];

  const treeRoots = treeQuery.data?.roots;

  const flowGraph = useMemo(() => {
    if (!treeRoots?.length) {
      return { edges: [], nodes: [] };
    }
    return buildPatrilinealFlowGraph(treeRoots, {
      collapsedIds,
      onSelectPerson: setSelectedNode,
      onToggleCollapse: handleToggleCollapse,
    });
  }, [treeRoots, collapsedIds, handleToggleCollapse]);

  const genealogy = genealogyQuery.data;
  const { canDeleteGenealogy } = computeGenealogyUiPermissions(
    permissions,
    genealogy?.myMembership?.role,
  );

  return (
    <div data-viewport-fit="true" className="flex min-h-0 flex-1 flex-col gap-4">
      <PageHeader
        title={`${genealogy?.name ?? 'Đang tải...'}`}
        description="Hiển thị các thế hệ theo dòng cha (họ nội). Hỗ trợ phóng to, thu nhỏ, kéo di chuyển, thu gọn từng nhánh và xem chi tiết thành viên."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm" variant="outline">
              <Link href={`/genealogies/${genealogyId}`}>
                <ArrowLeft className="size-4" />
                Quay lại sổ gia phả
              </Link>
            </Button>
          </div>
        }
      />

      {treeQuery.isLoading ? (
        <div className="text-muted-foreground rounded-xl border p-8 text-center text-sm">
          Đang dựng cây gia phả họ nội...
        </div>
      ) : treeQuery.isError ? (
        <ErrorState
          title="Không thể tải cây gia phả"
          description={toFriendlyVietnameseError(
            treeQuery.error,
            'Không thể tải cây gia phả. Vui lòng thử lại.',
          )}
        />
      ) : flowGraph.nodes.length === 0 ? (
        <EmptyState
          title="Chưa có dữ liệu thành viên trên cây gia phả"
          description="Hãy thêm thành viên và thiết lập quan hệ cha mẹ – con trong sổ gia phả để hiển thị cây."
        />
      ) : (
        <div className="bg-background relative min-h-0 w-full flex-1 overflow-hidden rounded-xl border shadow-xs">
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

          <div className="bg-card/90 text-muted-foreground pointer-events-none absolute top-3 left-3 flex flex-wrap items-center gap-3 rounded-lg border px-3 py-1.5 text-xs backdrop-blur-sm">
            <span className="text-foreground font-medium">
              Tổng: {treeQuery.data?.totalPersons ?? 0} thành viên
            </span>
          </div>
        </div>
      )}

      <Dialog open={Boolean(selectedNode)} onOpenChange={(open) => !open && setSelectedNode(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-md">
          {selectedNode && (
            <>
              <DialogHeader>
                <DialogTitle>{selectedNode.fullName}</DialogTitle>
                <DialogDescription>
                  {formatPersonLifespan(selectedNode)}
                  {selectedNode.generationIndex ? ` • Đời thứ ${selectedNode.generationIndex}` : ''}
                </DialogDescription>
              </DialogHeader>

              <div className="mt-2 flex flex-col gap-4">
                <div className="flex flex-wrap gap-1.5">
                  {selectedNode.branchName && (
                    <Badge variant="outline">
                      <GitFork className="mr-1 size-3" />
                      {selectedNode.branchName}
                    </Badge>
                  )}
                  {selectedNode.branchRole && (
                    <Badge variant="secondary">{selectedNode.branchRole}</Badge>
                  )}
                  <Badge variant="outline">
                    {getVerificationLabel(selectedNode.verificationStatus)}
                  </Badge>
                </div>

                {selectedNode.motherName && (
                  <div className="rounded-lg border p-3 text-sm">
                    <span className="text-muted-foreground text-xs">Mẹ:</span>
                    <div className="font-medium">{selectedNode.motherName}</div>
                  </div>
                )}

                {selectedNode.spouses.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-sm font-semibold">
                      Vợ / Chồng ({selectedNode.spouses.length})
                    </h4>
                    {selectedNode.spouses.map((sp) => (
                      <div key={sp.marriageId} className="rounded-lg border p-3 text-sm">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium">
                            {sp.marriageOrder ? `Đời #${sp.marriageOrder}: ` : ''}
                            {sp.fullName}
                          </span>
                          <Badge variant="secondary" className="text-[10px]">
                            {getMarriageStatusLabel(sp.marriageStatus)}
                          </Badge>
                        </div>
                        <p className="text-muted-foreground mt-1 text-xs">
                          {formatPersonLifespan(sp)} • {sp.childrenIds.length} con chung
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-col gap-2 pt-2">
                  <Button
                    type="button"
                    onClick={() => {
                      setProfilePersonId(selectedNode.personId);
                      setSelectedNode(null);
                    }}
                  >
                    <User className="size-4" />
                    Xem & chỉnh sửa hồ sơ
                  </Button>
                  <Button asChild variant="outline">
                    <Link
                      href={`/kinship?genealogyId=${genealogyId}&personAId=${selectedNode.personId}`}
                    >
                      <Scale className="size-4" />
                      Tra cứu vai vế
                    </Link>
                  </Button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <MemberProfileSheet
        genealogyId={genealogyId}
        personId={profilePersonId}
        canDelete={canDeleteGenealogy}
        branches={genealogy?.branches ?? []}
        onClose={() => setProfilePersonId(null)}
        onSelectPerson={(pid) => setProfilePersonId(pid)}
      />
    </div>
  );
}
