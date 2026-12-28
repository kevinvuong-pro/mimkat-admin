'use client';

import {
  List,
  Plus,
  User,
  Heart,
  Search,
  GitFork,
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  AlertTriangle,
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
  getGenderLabel,
  formatPersonLifespan,
  getLivingStatusLabel,
  getMarriageStatusLabel,
  toFriendlyVietnameseError,
} from '@/lib/giapha/vn-labels';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { AddMemberSheet } from '@/components/giapha/add-member-sheet';
import { EmptyState, ErrorState } from '@/components/ui/state-display';
import { computeGenealogyUiPermissions } from '@/lib/giapha/tree-helpers';
import { MemberProfileSheet } from '@/components/giapha/member-profile-sheet';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';
import type { PersonItem, MemberPositionType, TraditionalTreeNode } from '@/types/giapha';
import { getGenealogy, getTraditionalTree, listGenealogyPersons } from '@/services/giapha';
import { type FamilyFlowNode, buildPatrilinealFlowGraph } from '@/lib/giapha/reactflow-layout';

function FamilyPersonNodeCard({ data }: NodeProps<FamilyFlowNode>) {
  const { node, hasChildren, isCollapsed, isHighlighted, onSelectPerson, onToggleCollapse } = data;
  const lifespan = formatPersonLifespan(node);
  const isDaughterLeaf = node.isLeafInTraditionalView;

  return (
    <div
      className={`bg-card text-card-foreground w-[284px] rounded-xl border p-3 shadow-sm transition-shadow hover:shadow-md ${
        isHighlighted
          ? 'border-amber-500 ring-2 ring-amber-400/70'
          : isDaughterLeaf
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

function collectAllExpandableIds(roots: TraditionalTreeNode[]): Set<string> {
  const ids = new Set<string>();
  const walk = (n: TraditionalTreeNode) => {
    if (n.children.length > 0) ids.add(n.personId);
    for (const c of n.children) walk(c);
  };
  for (const r of roots) walk(r);
  return ids;
}

function collectMatchingIds(roots: TraditionalTreeNode[], query: string): Set<string> {
  const matches = new Set<string>();
  const q = query.trim().toLowerCase();
  if (!q) return matches;

  const walk = (n: TraditionalTreeNode) => {
    const inName = n.fullName.toLowerCase().includes(q);
    const inCommon = n.commonName?.toLowerCase().includes(q) ?? false;
    const inYear = n.birthYear ? String(n.birthYear).includes(q) : false;
    const inSpouse = n.spouses.some((s) => s.fullName.toLowerCase().includes(q));
    if (inName || inCommon || inYear || inSpouse) {
      matches.add(n.personId);
    }
    for (const c of n.children) walk(c);
  };
  for (const r of roots) walk(r);
  return matches;
}

export default function GenealogyTreePage() {
  const { id: genealogyId } = useParams<{ id: string }>();

  const [addDefaults, setAddDefaults] = useState<{
    parentId?: string;
    spouseId?: string;
    positionType?: MemberPositionType;
  }>({});
  const [searchText, setSearchText] = useState('');
  const [openAddMember, setOpenAddMember] = useState(false);
  const [viewMode, setViewMode] = useState<'list' | 'tree'>('tree');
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

  const permissions = useCurrentUserStore((s) => s.currentUser?.permissions) ?? [];
  const genealogy = genealogyQuery.data;
  const { isAdmin } = computeGenealogyUiPermissions(permissions, genealogy?.myMembership?.role);

  const treeRoots = treeQuery.data?.roots;
  const unlinkedMembers = treeQuery.data?.unlinkedMembers ?? [];
  const roster = rosterQuery.data?.items ?? [];

  const highlightedIds = useMemo(() => {
    if (!treeRoots?.length || !searchText.trim()) return new Set<string>();
    return collectMatchingIds(treeRoots, searchText);
  }, [treeRoots, searchText]);

  const flowGraph = useMemo(() => {
    if (!treeRoots?.length) {
      return { edges: [], nodes: [] };
    }
    return buildPatrilinealFlowGraph(treeRoots, {
      collapsedIds,
      highlightedIds,
      onToggleCollapse: handleToggleCollapse,
      onSelectPerson: (node) => setProfilePersonId(node.personId),
    });
  }, [treeRoots, collapsedIds, highlightedIds, handleToggleCollapse]);

  const groupedByGeneration = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    const filtered = q
      ? roster.filter(
          (p) =>
            p.fullName.toLowerCase().includes(q) ||
            (p.commonName?.toLowerCase().includes(q) ?? false) ||
            (p.birthYear ? String(p.birthYear).includes(q) : false),
        )
      : roster;

    const groups = new Map<string, PersonItem[]>();
    for (const p of filtered) {
      const key = p.generationIndex != null ? `Đời thứ ${p.generationIndex}` : 'Chưa ghi rõ đời';
      const arr = groups.get(key) ?? [];
      arr.push(p);
      groups.set(key, arr);
    }
    return Array.from(groups.entries());
  }, [roster, searchText]);

  const openQuickAddChild = (parentId: string) => {
    setProfilePersonId(null);
    setAddDefaults({ parentId, positionType: 'CHILD' });
    setOpenAddMember(true);
  };

  const openQuickAddSpouse = (spouseId: string) => {
    setProfilePersonId(null);
    setAddDefaults({ spouseId, positionType: 'SPOUSE' });
    setOpenAddMember(true);
  };

  return (
    <div data-viewport-fit="true" className="flex min-h-0 flex-1 flex-col gap-3">
      <PageHeader
        title={genealogy?.name ?? 'Cây gia phả'}
        description={
          isAdmin
            ? 'Nhấn vào từng thành viên để xem chi tiết, thêm con/vợ/chồng nhanh, chỉnh sửa hoặc quản lý quan hệ.'
            : 'Nhấn vào từng thành viên để xem chi tiết hoặc gửi đề xuất chỉnh sửa lên Quản trị viên gia phả.'
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm" variant="outline">
              <Link href="/genealogies">
                <ArrowLeft className="size-4" />
                Danh sách gia phả
              </Link>
            </Button>
            {isAdmin && (
              <Button
                size="sm"
                onClick={() => {
                  setAddDefaults({});
                  setOpenAddMember(true);
                }}
              >
                <Plus className="size-4" />
                Thêm thành viên
              </Button>
            )}
          </div>
        }
      />

      {/* Toolbar: Search + View Mode + Expand/Collapse */}
      <div className="bg-card flex flex-col gap-2.5 rounded-xl border p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="text-muted-foreground absolute top-2.5 left-3 size-4" />
          <Input
            value={searchText}
            className="h-9 pl-9"
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Tìm theo tên, tên thường gọi, năm sinh..."
          />
          {searchText.trim() && viewMode === 'tree' && (
            <span className="text-muted-foreground absolute top-2.5 right-3 text-xs">
              {highlightedIds.size} kết quả
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {viewMode === 'tree' && treeRoots && treeRoots.length > 0 && (
            <>
              <Button
                size="sm"
                type="button"
                variant="outline"
                onClick={() => setCollapsedIds(new Set())}
              >
                <ChevronsUpDown className="size-3.5" />
                Mở rộng
              </Button>
              <Button
                size="sm"
                type="button"
                variant="outline"
                onClick={() => setCollapsedIds(collectAllExpandableIds(treeRoots))}
              >
                <ChevronsDownUp className="size-3.5" />
                Thu gọn
              </Button>
            </>
          )}
          <div className="bg-muted/60 inline-flex rounded-lg border p-0.5">
            <Button
              size="sm"
              type="button"
              className="h-7 px-2.5 text-xs"
              onClick={() => setViewMode('tree')}
              variant={viewMode === 'tree' ? 'default' : 'ghost'}
            >
              <GitFork className="size-3.5" />
              Sơ đồ cây
            </Button>
            <Button
              size="sm"
              type="button"
              className="h-7 px-2.5 text-xs"
              onClick={() => setViewMode('list')}
              variant={viewMode === 'list' ? 'default' : 'ghost'}
            >
              <List className="size-3.5" />
              Danh sách theo đời
            </Button>
          </div>
        </div>
      </div>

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
                {m.generationIndex ? ` (Đ${m.generationIndex})` : ''}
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
      ) : viewMode === 'list' ? (
        groupedByGeneration.length === 0 ? (
          <EmptyState
            title="Không tìm thấy thành viên phù hợp"
            description="Thử tìm với từ khóa khác hoặc bấm xóa bộ lọc tìm kiếm."
          />
        ) : (
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
            {groupedByGeneration.map(([label, members]) => (
              <div key={label} className="space-y-2">
                <h3 className="text-foreground flex items-center gap-2 text-sm font-semibold">
                  <Badge variant="default">{label}</Badge>
                  <span className="text-muted-foreground text-xs font-normal">
                    ({members.length} thành viên)
                  </span>
                </h3>
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {members.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setProfilePersonId(p.id)}
                      className={`bg-card hover:border-primary/50 flex flex-col gap-1 rounded-xl border p-3 text-left transition-shadow hover:shadow-sm ${
                        p.isPatrilineal
                          ? 'border-l-primary border-l-4'
                          : 'border-muted-foreground/35 border-dashed'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold">{p.fullName}</span>
                        <Badge variant="outline" className="shrink-0 text-[10px]">
                          {getGenderLabel(p.gender)}
                        </Badge>
                      </div>
                      <span className="text-muted-foreground text-xs">
                        {formatPersonLifespan(p)}
                      </span>
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {p.isPrimaryAncestor && (
                          <Badge variant="default" className="text-[10px]">
                            Thủy Tổ gốc
                          </Badge>
                        )}
                        {!p.isPatrilineal && (
                          <Badge variant="secondary" className="text-[10px]">
                            Dâu / Rể
                          </Badge>
                        )}
                        <Badge variant="outline" className="text-[10px]">
                          {getLivingStatusLabel(p.livingStatus)}
                        </Badge>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )
      ) : flowGraph.nodes.length === 0 ? (
        <EmptyState
          title="Chưa có thành viên trên cây gia phả"
          description={
            isAdmin
              ? 'Hãy bấm "Thêm thành viên" để khởi tạo Thủy Tổ và bắt đầu dựng cây gia phả.'
              : 'Quản trị viên chưa cập nhật dữ liệu thành viên cho gia phả này.'
          }
          action={
            isAdmin ? (
              <Button
                size="sm"
                onClick={() => {
                  setAddDefaults({ positionType: 'ROOT' });
                  setOpenAddMember(true);
                }}
              >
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
        onQuickAddChild={isAdmin ? openQuickAddChild : undefined}
        onQuickAddSpouse={isAdmin ? openQuickAddSpouse : undefined}
      />

      {isAdmin && (
        <AddMemberSheet
          roster={roster}
          open={openAddMember}
          genealogyId={genealogyId}
          defaultParentId={addDefaults.parentId}
          defaultSpouseId={addDefaults.spouseId}
          defaultPositionType={addDefaults.positionType}
          onAdded={(newPersonId) => setProfilePersonId(newPersonId)}
          onOpenChange={(open) => {
            setOpenAddMember(open);
            if (!open) setAddDefaults({});
          }}
        />
      )}
    </div>
  );
}
