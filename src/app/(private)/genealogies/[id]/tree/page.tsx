'use client';

import {
  User,
  Heart,
  Scale,
  GitFork,
  Network,
  ArrowLeft,
  RotateCcw,
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
} from 'lucide-react';
import '@xyflow/react/dist/style.css';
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
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { useMemo, useState, useCallback } from 'react';

import {
  Sheet,
  SheetTitle,
  SheetHeader,
  SheetContent,
  SheetDescription,
} from '@/components/ui/sheet';
import {
  formatPersonLifespan,
  getVerificationLabel,
  getMarriageStatusLabel,
  toFriendlyVietnameseError,
} from '@/lib/giapha/vn-labels';
import {
  collectDeepNodeIds,
  type FamilyFlowNode,
  buildPatrilinealFlowGraph,
} from '@/lib/giapha/reactflow-layout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import type { TraditionalTreeNode } from '@/types/giapha';
import { EmptyState, ErrorState } from '@/components/ui/state-display';
import { FormField, SELECT_CLASS_NAME } from '@/components/giapha/giapha-shared';
import { getGenealogy, getTraditionalTree, listGenealogyPersons } from '@/services/giapha';

function FamilyPersonNodeCard({ data }: NodeProps<FamilyFlowNode>) {
  const { node, hasChildren, isCollapsed, onSelectPerson, onToggleCollapse } = data;
  const lifespan = formatPersonLifespan(node);
  const isDaughterLeaf = node.isLeafInTraditionalView;

  return (
    <div
      className={`bg-card text-card-foreground w-[276px] rounded-xl border p-3 shadow-sm transition-shadow hover:shadow-md ${
        isDaughterLeaf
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

        <div className="flex flex-wrap gap-1">
          {node.branchName && (
            <Badge variant="outline" className="h-5 px-1.5 text-[10px]">
              {node.branchName}
            </Badge>
          )}
          {node.birthOrderInFamily && (
            <Badge variant="secondary" className="h-5 px-1.5 text-[10px]">
              Con thứ {node.birthOrderInFamily}
            </Badge>
          )}
          {isDaughterLeaf && (
            <Badge variant="secondary" className="h-5 px-1.5 text-[10px]">
              Con gái (nút lá)
            </Badge>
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
                  <span className="truncate font-medium">
                    {sp.marriageOrder ? `#${sp.marriageOrder} ` : ''}
                    {sp.fullName}
                  </span>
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

        {isDaughterLeaf && node.recordedChildrenCount > 0 && (
          <p className="text-muted-foreground text-[11px]">
            Ghi nhận {node.recordedChildrenCount} người con trong cơ sở dữ liệu
          </p>
        )}

        {isCollapsed && hasChildren && (
          <p className="text-primary text-[11px] font-medium">
            Đang thu gọn {node.children.length} người con trực tiếp — nhấn mũi tên để mở
          </p>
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

  const [branchId, setBranchId] = useState('');
  const [maxDepth, setMaxDepth] = useState('8');
  const [rootPersonId, setRootPersonId] = useState('');
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(new Set());
  const [selectedNode, setSelectedNode] = useState<null | TraditionalTreeNode>(null);

  const genealogyQuery = useQuery({
    queryKey: ['genealogy', genealogyId],
    queryFn: () => getGenealogy(genealogyId),
  });
  const treeQuery = useQuery({
    queryKey: ['tree', genealogyId, branchId, rootPersonId, maxDepth],
    queryFn: () =>
      getTraditionalTree(genealogyId, {
        branchId: branchId || undefined,
        maxDepth: Number(maxDepth) || 8,
        rootPersonId: rootPersonId || undefined,
      }),
  });
  const personsQuery = useQuery({
    queryKey: ['genealogy-persons', genealogyId, 'tree-root-options'],
    queryFn: () => listGenealogyPersons(genealogyId, { page: 1, limit: 100 }),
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

  const handleExpandAll = () => setCollapsedIds(new Set());
  const handleCollapseDeep = () => {
    if (!treeQuery.data?.roots) return;
    setCollapsedIds(collectDeepNodeIds(treeQuery.data.roots, 2));
  };

  const genealogy = genealogyQuery.data;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={`Cây gia phả họ nội — ${genealogy?.name ?? 'Đang tải...'}`}
        description="Hiển thị các thế hệ theo dòng cha (họ nội). Hỗ trợ phóng to, thu nhỏ, kéo di chuyển, thu gọn từng nhánh và xem chi tiết thành viên."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm" variant="outline">
              <Link href={`/genealogies/${genealogyId}`}>
                <ArrowLeft className="size-4" />
                Quay lại sổ gia phả
              </Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link href={`/genealogies/${genealogyId}/graph`}>
                <Network className="size-4" />
                Sơ đồ quan hệ
              </Link>
            </Button>
          </div>
        }
      />

      <Card>
        <CardContent className="grid gap-3 py-3 md:grid-cols-4">
          <FormField label="Lọc theo chi họ">
            <select
              value={branchId}
              className={SELECT_CLASS_NAME}
              onChange={(e) => setBranchId(e.target.value)}
            >
              <option value="">Tất cả các chi họ</option>
              {(genealogy?.branches ?? []).map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </FormField>

          <FormField label="Chọn người gốc">
            <select
              value={rootPersonId}
              className={SELECT_CLASS_NAME}
              onChange={(e) => setRootPersonId(e.target.value)}
            >
              <option value="">Tự động (Thủy tổ / Đời cao nhất)</option>
              {(personsQuery.data?.items ?? []).map((gp) => (
                <option key={gp.personId} value={gp.personId}>
                  {gp.person.fullName}
                  {gp.generationIndex ? ` (Đời ${gp.generationIndex})` : ''}
                </option>
              ))}
            </select>
          </FormField>

          <FormField label="Độ sâu thế hệ">
            <select
              value={maxDepth}
              className={SELECT_CLASS_NAME}
              onChange={(e) => setMaxDepth(e.target.value)}
            >
              <option value="3">3 đời</option>
              <option value="5">5 đời</option>
              <option value="8">8 đời</option>
              <option value="12">12 đời</option>
            </select>
          </FormField>

          <div className="flex flex-wrap items-end gap-2">
            <Button size="sm" type="button" variant="outline" onClick={handleExpandAll}>
              <ChevronsUpDown className="size-4" />
              Mở hết
            </Button>
            <Button size="sm" type="button" variant="outline" onClick={handleCollapseDeep}>
              <ChevronsDownUp className="size-4" />
              Thu gọn
            </Button>
            <Button
              size="sm"
              type="button"
              variant="ghost"
              onClick={() => {
                setBranchId('');
                setRootPersonId('');
                setMaxDepth('8');
                setCollapsedIds(new Set());
              }}
            >
              <RotateCcw className="size-4" />
            </Button>
          </div>
        </CardContent>
      </Card>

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
        <div className="bg-background relative h-[68vh] min-h-[520px] w-full overflow-hidden rounded-xl border shadow-xs">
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
              nodeColor={(n) =>
                (n.data as FamilyFlowNode['data'])?.node?.isLeafInTraditionalView
                  ? '#cbd5e1'
                  : '#3b82f6'
              }
            />
          </ReactFlow>

          <div className="bg-card/90 text-muted-foreground pointer-events-none absolute top-3 left-3 flex flex-wrap items-center gap-3 rounded-lg border px-3 py-1.5 text-xs backdrop-blur-sm">
            <span className="flex items-center gap-1.5">
              <span className="bg-primary inline-block size-2.5 rounded-sm" />
              Nhánh chính (họ nội)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="border-muted-foreground/60 inline-block size-2.5 rounded-sm border border-dashed" />
              Con gái (nút lá)
            </span>
            <span className="text-foreground font-medium">
              Tổng: {treeQuery.data?.totalPersons ?? 0} thành viên
            </span>
          </div>
        </div>
      )}

      <Sheet open={Boolean(selectedNode)} onOpenChange={(open) => !open && setSelectedNode(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-md">
          {selectedNode && (
            <>
              <SheetHeader>
                <SheetTitle>{selectedNode.fullName}</SheetTitle>
                <SheetDescription>
                  {formatPersonLifespan(selectedNode)}
                  {selectedNode.generationIndex ? ` • Đời thứ ${selectedNode.generationIndex}` : ''}
                </SheetDescription>
              </SheetHeader>

              <div className="mt-5 flex flex-col gap-4 px-4 pb-6">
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
                  <Button asChild>
                    <Link href={`/persons/${selectedNode.personId}`}>
                      <User className="size-4" />
                      Xem hồ sơ chi tiết
                    </Link>
                  </Button>
                  <Button asChild variant="outline">
                    <Link
                      href={`/genealogies/${genealogyId}/graph?personId=${selectedNode.personId}`}
                    >
                      <Network className="size-4" />
                      Mở sơ đồ quan hệ
                    </Link>
                  </Button>
                  <Button asChild variant="outline">
                    <Link href={`/kinship?personAId=${selectedNode.personId}`}>
                      <Scale className="size-4" />
                      Tra cứu vai vế
                    </Link>
                  </Button>
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
