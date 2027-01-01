'use client';

import '@xyflow/react/dist/style.css';
import {
  List,
  Heart,
  Users,
  Eraser,
  ZoomIn,
  Network,
  ZoomOut,
  Crosshair,
  Maximize2,
  AlertCircle,
  ChevronDown,
  ChevronRight,
  UnfoldVertical,
} from 'lucide-react';
import {
  Handle,
  MiniMap,
  Position,
  type Edge,
  type Node,
  ReactFlow,
  Background,
  MarkerType,
  useReactFlow,
  useEdgesState,
  useNodesState,
  type NodeProps,
  ReactFlowProvider,
} from '@xyflow/react';
import { memo, useMemo, useState, useEffect, useCallback } from 'react';

import { cn } from '@/lib/utils';
import {
  TREE_NODE_WIDTH,
  TREE_NODE_HEIGHT,
  computeGenerations,
  computeTreePositions,
  computeCollapsedHiddenIds,
  computeDefaultCollapsedFemaleIds,
} from '@/lib/genealogy/tree-layout';
import { Badge } from '@/components/ui/badge';
import { PersonAvatar } from './person-avatar';
import { Button } from '@/components/ui/button';
import { formatAgeLabel, formatLifeYears } from './genealogy-labels';
import type { GraphPersonNode, GenealogyGraphData } from '@/types/genealogy';

type NodeHighlightState = 'none' | 'dimmed' | 'ancestor' | 'selected' | 'descendant';

type PersonNodeData = {
  generation: number;
  hasChildren: boolean;
  isCollapsed: boolean;
  person: GraphPersonNode;
  highlight: NodeHighlightState;
  onToggleCollapse: (personId: string) => void;
};

type PersonFlowNode = Node<PersonNodeData, 'person'>;
type UnionNodeData = { isHighlighted: boolean };
type UnionFlowNode = Node<UnionNodeData, 'union'>;
type TreeFlowNode = UnionFlowNode | PersonFlowNode;

const UNION_NODE_SIZE = 24;

const UnionNodeComponent = memo(function UnionNodeComponent({ data }: NodeProps<UnionFlowNode>) {
  return (
    <div
      className={cn(
        'bg-background flex size-6 items-center justify-center rounded-full border shadow-xs transition-colors',
        data.isHighlighted ? 'border-primary' : 'border-rose-400/70',
      )}
    >
      <Handle
        id="left"
        type="target"
        position={Position.Left}
        className="!pointer-events-none !h-1 !w-1 !border-0 !bg-transparent"
      />
      <span className="text-[11px] leading-none font-bold text-rose-500">♥</span>
      <Handle
        id="right"
        type="source"
        position={Position.Right}
        className="!pointer-events-none !h-1 !w-1 !border-0 !bg-transparent"
      />
      <Handle
        id="bottom"
        type="source"
        position={Position.Bottom}
        className="!pointer-events-none !h-1 !w-1 !border-0 !bg-transparent"
      />
    </div>
  );
});

const PersonNodeComponent = memo(function PersonNodeComponent({ data }: NodeProps<PersonFlowNode>) {
  const { person, highlight, generation, hasChildren, isCollapsed, onToggleCollapse } = data;

  const stateClass =
    highlight === 'selected'
      ? 'border-primary ring-2 ring-primary/40 shadow-lg'
      : highlight === 'ancestor'
        ? 'border-amber-500 ring-2 ring-amber-500/35 bg-amber-500/5 shadow-md'
        : highlight === 'descendant'
          ? 'border-emerald-500 ring-2 ring-emerald-500/35 bg-emerald-500/5 shadow-md'
          : highlight === 'dimmed'
            ? 'opacity-35'
            : 'hover:border-primary/45 hover:shadow-md';

  const lifeYears = formatLifeYears(person);

  return (
    <div
      className={cn(
        'bg-card text-card-foreground relative w-[264px] overflow-hidden rounded-2xl border shadow-xs transition-all duration-150',
        stateClass,
      )}
    >
      <Handle
        type="target"
        id="parent-in"
        position={Position.Top}
        className="!bg-primary/70 !border-background !h-2.5 !w-2.5 !border-2"
      />
      <Handle
        type="target"
        id="spouse-in"
        position={Position.Left}
        className="!border-background !h-2 !w-2 !border !bg-rose-400"
      />
      <Handle
        type="source"
        id="spouse-out"
        position={Position.Right}
        className="!border-background !h-2 !w-2 !border !bg-rose-400"
      />

      <div className="space-y-2 p-3">
        <div className="flex items-start gap-2.5">
          <PersonAvatar
            size="md"
            avatar={person.avatar}
            gender={person.gender}
            name={person.fullName}
            isDeceased={person.isDeceased}
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1">
              <span className="text-muted-foreground bg-muted rounded px-1.5 py-0.5 text-[10px] font-medium">
                Đời {generation}
              </span>
              {person.isDeceased ? (
                <Badge variant="outline" className="px-1.5 py-0 text-[10px]">
                  Đã mất
                </Badge>
              ) : (
                <span className="inline-flex items-center gap-1 text-[10px] text-emerald-700 dark:text-emerald-400">
                  <span className="size-1.5 rounded-full bg-emerald-500" />
                  Còn sống
                </span>
              )}
            </div>
            <p className="mt-1 truncate text-sm leading-tight font-semibold tracking-tight">
              {person.fullName}
            </p>
            <p className="text-muted-foreground mt-0.5 truncate text-[11px] tabular-nums">
              {lifeYears} • {formatAgeLabel(person.age, person.isDeceased)}
            </p>
          </div>
        </div>

        {person.externalSpouses.length > 0 ? (
          <div className="bg-muted/60 text-muted-foreground flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11px]">
            <Heart className="size-3 shrink-0 text-rose-500 dark:text-rose-400" />
            <span className="truncate">
              {person.externalSpouses.map((s) => s.spouseName || 'Chưa rõ').join(', ')}
            </span>
          </div>
        ) : null}

        <div className="text-muted-foreground flex items-center justify-between border-t pt-1.5 text-[11px]">
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Users className="size-3" />
            {person.childCount} con • {person.spouseCount} vợ/chồng
          </span>
          {hasChildren ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleCollapse(person.id);
              }}
              aria-label={
                isCollapsed ? `Mở nhánh ${person.fullName}` : `Thu gọn nhánh ${person.fullName}`
              }
              className="hover:bg-accent hover:text-foreground inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[10px] font-medium transition-colors"
            >
              {isCollapsed ? (
                <>
                  <ChevronRight className="size-3" /> Mở nhánh
                </>
              ) : (
                <>
                  <ChevronDown className="size-3" /> Thu gọn
                </>
              )}
            </button>
          ) : null}
        </div>
      </div>

      <Handle
        type="source"
        id="child-out"
        position={Position.Bottom}
        className="!bg-primary/70 !border-background !h-2.5 !w-2.5 !border-2"
      />
    </div>
  );
});

const nodeTypes = { union: UnionNodeComponent, person: PersonNodeComponent };

export interface GenealogyTreeProps {
  graph: GenealogyGraphData;
  onClearHighlight: () => void;
  focusedPersonId?: null | string;
  selectedPersonId: null | string;
  onSelectPerson: (personId: string) => void;
  onFocusSubtree?: (personId: null | string) => void;
  onViewModeChange?: (mode: 'list' | 'tree') => void;
  highlight: null | { personId: string; ancestorIds: string[]; descendantIds: string[] };
}

function resolveNodeHighlight(
  personId: string,
  selectedPersonId: null | string,
  highlight: GenealogyTreeProps['highlight'],
  ancestorSet: ReadonlySet<string>,
  descendantSet: ReadonlySet<string>,
): NodeHighlightState {
  if (highlight) {
    if (personId === highlight.personId) return 'selected';
    if (ancestorSet.has(personId)) return 'ancestor';
    if (descendantSet.has(personId)) return 'descendant';
    return 'dimmed';
  }
  if (personId === selectedPersonId) return 'selected';
  return 'none';
}

function GenealogyTreeInner({
  graph,
  highlight,
  onFocusSubtree,
  onSelectPerson,
  focusedPersonId,
  onClearHighlight,
  onViewModeChange,
  selectedPersonId,
}: GenealogyTreeProps) {
  const { zoomIn, fitView, zoomOut } = useReactFlow();

  const [viewMode, setViewMode] = useState<'list' | 'tree'>('tree');
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(() =>
    computeDefaultCollapsedFemaleIds(graph),
  );
  const [lifeFilter, setLifeFilter] = useState<'ALL' | 'LIVING' | 'DECEASED'>('ALL');

  const hiddenIds = useMemo(
    () => computeCollapsedHiddenIds(graph.edges, collapsedIds),
    [collapsedIds, graph.edges],
  );
  const filteredPersons = useMemo(() => {
    return graph.nodes.filter((p) => {
      if (hiddenIds.has(p.id)) return false;
      if (lifeFilter === 'LIVING' && p.isDeceased) return false;
      if (lifeFilter === 'DECEASED' && !p.isDeceased) return false;
      return true;
    });
  }, [graph.nodes, hiddenIds, lifeFilter]);
  const generations = useMemo(() => computeGenerations(graph), [graph]);
  const listByGeneration = useMemo(() => {
    const groups = new Map<number, GraphPersonNode[]>();
    for (const p of filteredPersons) {
      const g = generations.get(p.id) ?? 1;
      groups.set(g, [...(groups.get(g) ?? []), p]);
    }
    return [...groups.entries()].sort(([a], [b]) => a - b);
  }, [filteredPersons, generations]);
  // Expensive Dagre layout runs ONLY when visible topology changes (NOT on selection/highlight!)
  const positionByNodeId = useMemo(
    () => computeTreePositions(filteredPersons, graph.edges, generations),
    [filteredPersons, graph.edges, generations],
  );
  const ancestorSet = useMemo(() => new Set(highlight?.ancestorIds ?? []), [highlight]);
  const descendantSet = useMemo(() => new Set(highlight?.descendantIds ?? []), [highlight]);

  // Build union junction nodes for visible married couples who share at least 1 visible child
  const unionLayout = useMemo(() => {
    const visibleIdSet = new Set(filteredPersons.map((p) => p.id));
    const pairKey = (a: string, b: string) => (a < b ? `${a}::${b}` : `${b}::${a}`);

    const parentsByChild = new Map<string, Set<string>>();
    for (const e of graph.edges) {
      if (e.kind !== 'PARENT_CHILD') continue;
      if (!visibleIdSet.has(e.source) || !visibleIdSet.has(e.target)) continue;
      const set = parentsByChild.get(e.target);
      if (set) set.add(e.source);
      else parentsByChild.set(e.target, new Set([e.source]));
    }

    const marriageByPair = new Map<string, { edgeId: string; leftId: string; rightId: string }>();
    for (const e of graph.edges) {
      if (e.kind !== 'MARRIAGE') continue;
      if (!visibleIdSet.has(e.source) || !visibleIdSet.has(e.target)) continue;
      const key = pairKey(e.source, e.target);
      if (marriageByPair.has(key)) continue;
      const sPos = positionByNodeId.get(e.source);
      const tPos = positionByNodeId.get(e.target);
      const flip = Boolean(sPos && tPos && sPos.x > tPos.x);
      marriageByPair.set(key, {
        edgeId: e.id,
        leftId: flip ? e.target : e.source,
        rightId: flip ? e.source : e.target,
      });
    }

    const childrenByUnionId = new Map<string, string[]>();
    const unionIdByPair = new Map<string, string>();
    const handledChildEdges = new Set<string>();

    for (const [childId, parentSet] of parentsByChild.entries()) {
      const parentList = [...parentSet];
      if (parentList.length < 2) continue;

      let matchedKey: null | string = null;
      let matchedPair: null | [string, string] = null;
      for (let i = 0; i < parentList.length && !matchedKey; i++) {
        for (let j = i + 1; j < parentList.length; j++) {
          const key = pairKey(parentList[i], parentList[j]);
          if (marriageByPair.has(key)) {
            matchedKey = key;
            matchedPair = [parentList[i], parentList[j]];
            break;
          }
        }
      }
      if (!matchedKey || !matchedPair) continue;

      const unionId = `union:${matchedKey}`;
      unionIdByPair.set(matchedKey, unionId);
      childrenByUnionId.set(unionId, [...(childrenByUnionId.get(unionId) ?? []), childId]);
      handledChildEdges.add(`${matchedPair[0]}->${childId}`);
      handledChildEdges.add(`${matchedPair[1]}->${childId}`);
    }

    const unionNodes: UnionFlowNode[] = [];
    for (const [key, unionId] of unionIdByPair.entries()) {
      const pair = marriageByPair.get(key);
      if (!pair) continue;
      const leftPos = positionByNodeId.get(pair.leftId) ?? { x: 0, y: 0 };
      const rightPos = positionByNodeId.get(pair.rightId) ?? { x: 0, y: 0 };
      const midX = (leftPos.x + TREE_NODE_WIDTH + rightPos.x) / 2 - UNION_NODE_SIZE / 2;
      const midY = (leftPos.y + rightPos.y) / 2 + TREE_NODE_HEIGHT / 2 - UNION_NODE_SIZE / 2;

      unionNodes.push({
        id: unionId,
        type: 'union',
        draggable: false,
        selectable: false,
        connectable: false,
        data: { isHighlighted: false },
        position: { x: midX, y: midY },
      });
    }

    const edges: Edge[] = [];
    const seenMarriagePairs = new Set<string>();

    for (const e of graph.edges) {
      if (!visibleIdSet.has(e.source) || !visibleIdSet.has(e.target)) continue;

      if (e.kind === 'MARRIAGE') {
        const key = pairKey(e.source, e.target);
        if (seenMarriagePairs.has(key)) continue;
        seenMarriagePairs.add(key);

        const pair = marriageByPair.get(key);
        if (!pair) continue;
        const unionId = unionIdByPair.get(key);

        if (unionId) {
          edges.push(
            {
              target: unionId,
              type: 'straight',
              id: `${e.id}:left`,
              source: pair.leftId,
              targetHandle: 'left',
              data: { kind: 'MARRIAGE' },
              sourceHandle: 'spouse-out',
              style: { strokeWidth: 2, strokeDasharray: '6 4', stroke: 'rgb(244 63 94 / 0.85)' },
            },
            {
              source: unionId,
              type: 'straight',
              id: `${e.id}:right`,
              target: pair.rightId,
              sourceHandle: 'right',
              targetHandle: 'spouse-in',
              data: { kind: 'MARRIAGE' },
              style: { strokeWidth: 2, strokeDasharray: '6 4', stroke: 'rgb(244 63 94 / 0.85)' },
            },
          );
        } else {
          edges.push({
            id: e.id,
            label: '♥',
            type: 'straight',
            source: pair.leftId,
            target: pair.rightId,
            targetHandle: 'spouse-in',
            data: { kind: 'MARRIAGE' },
            sourceHandle: 'spouse-out',
            labelBgStyle: { fillOpacity: 0.9, fill: 'var(--background)' },
            labelStyle: { fontSize: 12, fontWeight: 700, fill: 'rgb(225 29 72)' },
            style: { strokeWidth: 2, strokeDasharray: '6 4', stroke: 'rgb(244 63 94 / 0.85)' },
          });
        }
        continue;
      }

      // Skip individual parent→child edges that are routed through the couple's shared union node
      if (handledChildEdges.has(`${e.source}->${e.target}`)) continue;

      const isHighlighted =
        highlight &&
        ((ancestorSet.has(e.source) &&
          (ancestorSet.has(e.target) || e.target === highlight.personId)) ||
          ((descendantSet.has(e.source) || e.source === highlight.personId) &&
            descendantSet.has(e.target)));

      edges.push({
        id: e.id,
        type: 'step',
        source: e.source,
        target: e.target,
        sourceHandle: 'child-out',
        targetHandle: 'parent-in',
        data: { relType: e.type, kind: 'PARENT_CHILD' },
        style: {
          strokeWidth: isHighlighted ? 2.5 : 1.75,
          stroke: isHighlighted ? 'var(--primary)' : 'var(--border)',
        },
        markerEnd: {
          width: 14,
          height: 14,
          type: MarkerType.ArrowClosed,
          color: isHighlighted ? 'var(--primary)' : 'var(--muted-foreground)',
        },
      });
    }

    // Add single shared trunk + horizontal bus edges from each union junction down to all its children
    for (const [key, unionId] of unionIdByPair.entries()) {
      const pair = marriageByPair.get(key);
      const childIds = childrenByUnionId.get(unionId) ?? [];
      if (!pair || childIds.length === 0) continue;

      for (const childId of childIds) {
        const isHighlighted =
          highlight &&
          (((ancestorSet.has(pair.leftId) || ancestorSet.has(pair.rightId)) &&
            (ancestorSet.has(childId) || childId === highlight.personId)) ||
            ((descendantSet.has(pair.leftId) ||
              descendantSet.has(pair.rightId) ||
              pair.leftId === highlight.personId ||
              pair.rightId === highlight.personId) &&
              descendantSet.has(childId)));

        edges.push({
          type: 'step',
          source: unionId,
          target: childId,
          sourceHandle: 'bottom',
          targetHandle: 'parent-in',
          id: `${unionId}->${childId}`,
          data: { kind: 'PARENT_CHILD' },
          style: {
            strokeWidth: isHighlighted ? 2.5 : 1.75,
            stroke: isHighlighted ? 'var(--primary)' : 'var(--border)',
          },
          markerEnd: {
            width: 14,
            height: 14,
            type: MarkerType.ArrowClosed,
            color: isHighlighted ? 'var(--primary)' : 'var(--muted-foreground)',
          },
        });
      }
    }

    return { edges, unionNodes };
  }, [ancestorSet, descendantSet, filteredPersons, graph.edges, highlight, positionByNodeId]);

  const handleToggleCollapse = useCallback((personId: string) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(personId)) next.delete(personId);
      else next.add(personId);
      return next;
    });
  }, []);

  const [nodes, setNodes, onNodesChange] = useNodesState<TreeFlowNode>([]);

  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);

  // Sync topological nodes + union junction nodes when layout/topology changes
  useEffect(() => {
    setNodes((prev) => {
      const prevHighlightById = new Map(
        prev
          .filter((n): n is PersonFlowNode => n.type === 'person')
          .map((n) => [n.id, n.data.highlight]),
      );
      const personNodes: PersonFlowNode[] = filteredPersons.map((person) => ({
        id: person.id,
        type: 'person',
        position: positionByNodeId.get(person.id) ?? { x: 0, y: 0 },
        data: {
          person,
          hasChildren: person.childCount > 0,
          onToggleCollapse: handleToggleCollapse,
          isCollapsed: collapsedIds.has(person.id),
          generation: generations.get(person.id) ?? 1,
          highlight: prevHighlightById.get(person.id) ?? 'none',
        },
      }));
      return [...personNodes, ...unionLayout.unionNodes];
    });
  }, [
    filteredPersons,
    positionByNodeId,
    generations,
    collapsedIds,
    handleToggleCollapse,
    unionLayout.unionNodes,
    setNodes,
  ]);

  // Lightweight O(N) highlight/selection update preserving existing node coordinates
  useEffect(() => {
    setNodes((prev) =>
      prev.map((node) => {
        if (node.type !== 'person') return node;
        const nextHighlight = resolveNodeHighlight(
          node.id,
          selectedPersonId,
          highlight,
          ancestorSet,
          descendantSet,
        );
        if (node.data.highlight === nextHighlight) return node;
        return {
          ...node,
          data: {
            ...node.data,
            highlight: nextHighlight,
          },
        };
      }),
    );
  }, [selectedPersonId, highlight, ancestorSet, descendantSet, setNodes]);

  const computedEdges = unionLayout.edges;

  useEffect(() => {
    setEdges(computedEdges);
  }, [computedEdges, setEdges]);

  // Re-center viewport when switching focused subtree
  useEffect(() => {
    if (viewMode !== 'tree') return;
    const timer = window.setTimeout(() => {
      void fitView({ padding: 0.2, duration: 300 });
    }, 60);
    return () => window.clearTimeout(timer);
  }, [focusedPersonId, fitView, viewMode]);

  return (
    <div className="flex flex-col gap-3">
      {graph.hasMore || focusedPersonId ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200">
          <div className="flex items-center gap-2">
            <AlertCircle className="size-4 shrink-0" />
            <span>
              {focusedPersonId
                ? `Đang hiển thị nhánh tập trung (${graph.nodes.length} / ${graph.totalPersons} thành viên).`
                : `Gia phả lớn: đang hiển thị ${graph.nodes.length} / ${graph.totalPersons} thành viên đầu tiên để đảm bảo hiệu năng.`}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {selectedPersonId && onFocusSubtree && selectedPersonId !== focusedPersonId ? (
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-xs"
                onClick={() => onFocusSubtree(selectedPersonId)}
              >
                <Crosshair className="mr-1 size-3.5" />
                Tập trung vào người đang chọn
              </Button>
            ) : null}
            {focusedPersonId && onFocusSubtree ? (
              <Button
                size="sm"
                variant="secondary"
                className="h-7 text-xs"
                onClick={() => onFocusSubtree(null)}
              >
                Xem toàn cây
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Toolbar */}
      <div className="bg-surface-elevated flex flex-wrap items-center justify-between gap-2 rounded-xl border p-2 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Lọc trạng thái"
            className="bg-muted inline-flex rounded-lg p-0.5 text-xs"
          >
            {(
              [
                ['ALL', 'Tất cả'],
                ['LIVING', 'Còn sống'],
                ['DECEASED', 'Đã mất'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={lifeFilter === key}
                onClick={() => setLifeFilter(key)}
                className={cn(
                  'rounded-md px-2.5 py-1 font-medium transition-colors',
                  lifeFilter === key
                    ? 'bg-background text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {viewMode === 'tree' ? (
            <div className="hidden items-center gap-1.5 sm:flex">
              <Button
                size="icon"
                title="Phóng to"
                variant="outline"
                className="size-8"
                aria-label="Phóng to sơ đồ"
                onClick={() => zoomIn({ duration: 200 })}
              >
                <ZoomIn className="size-3.5" />
              </Button>
              <Button
                size="icon"
                title="Thu nhỏ"
                variant="outline"
                className="size-8"
                aria-label="Thu nhỏ sơ đồ"
                onClick={() => zoomOut({ duration: 200 })}
              >
                <ZoomOut className="size-3.5" />
              </Button>
              <Button
                size="icon"
                variant="outline"
                className="size-8"
                title="Vừa màn hình"
                aria-label="Căn vừa màn hình"
                onClick={() => fitView({ padding: 0.2, duration: 350 })}
              >
                <Maximize2 className="size-3.5" />
              </Button>
              {collapsedIds.size > 0 ? (
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 text-xs"
                  onClick={() => setCollapsedIds(new Set())}
                >
                  <UnfoldVertical className="mr-1 size-3.5" />
                  Mở hết
                </Button>
              ) : null}
            </div>
          ) : null}

          {highlight ? (
            <Button
              size="sm"
              variant="secondary"
              onClick={onClearHighlight}
              title="Bỏ tô sáng trực hệ"
              aria-label="Bỏ tô sáng trực hệ"
              className="h-8 gap-1.5 text-xs"
            >
              <Eraser className="size-3.5" />
              <span className="hidden sm:inline">Bỏ tô sáng</span>
            </Button>
          ) : null}

          <div
            role="group"
            aria-label="Chế độ xem"
            className="bg-muted inline-flex rounded-lg p-0.5 text-xs"
          >
            <button
              type="button"
              aria-pressed={viewMode === 'tree'}
              onClick={() => {
                setViewMode('tree');
                onViewModeChange?.('tree');
              }}
              className={cn(
                'inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium transition-colors',
                viewMode === 'tree'
                  ? 'bg-background text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <Network className="size-3.5" />
              <span className="hidden sm:inline">Sơ đồ</span>
            </button>
            <button
              type="button"
              aria-pressed={viewMode === 'list'}
              onClick={() => {
                setViewMode('list');
                onViewModeChange?.('list');
              }}
              className={cn(
                'inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium transition-colors',
                viewMode === 'list'
                  ? 'bg-background text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <List className="size-3.5" />
              <span className="hidden sm:inline">Danh sách</span>
            </button>
          </div>
        </div>
      </div>

      {viewMode === 'list' ? (
        <div className="space-y-4">
          {listByGeneration.map(([gen, members]) => (
            <section key={gen} className="space-y-2">
              <h3 className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
                Đời {gen} ({members.length})
              </h3>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {members.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onSelectPerson(p.id)}
                    className="bg-card hover:border-primary/45 flex items-center gap-3 rounded-xl border p-3 text-left transition-all hover:shadow-xs"
                  >
                    <PersonAvatar
                      avatar={p.avatar}
                      gender={p.gender}
                      name={p.fullName}
                      isDeceased={p.isDeceased}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{p.fullName}</p>
                      <p className="text-muted-foreground text-xs tabular-nums">
                        {formatLifeYears(p)} • {formatAgeLabel(p.age, p.isDeceased)}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="bg-surface relative h-[calc(100vh-18rem)] min-h-[480px] w-full overflow-hidden rounded-2xl border">
          <ReactFlow
            fitView
            maxZoom={2}
            edges={edges}
            nodes={nodes}
            minZoom={0.18}
            nodeTypes={nodeTypes}
            onEdgesChange={onEdgesChange}
            onNodesChange={onNodesChange}
            proOptions={{ hideAttribution: true }}
            onNodeClick={(_, node) => {
              if (node.type === 'person') onSelectPerson(node.id);
            }}
          >
            <Background gap={20} size={1} className="opacity-50" />
            <MiniMap
              pannable
              zoomable
              style={{ height: 84, width: 128 }}
              nodeStrokeColor={() => 'transparent'}
              className="!bg-background/90 !m-2.5 !rounded-lg !border"
              nodeColor={(n) => (n.type === 'union' ? 'transparent' : 'var(--muted-foreground)')}
            />
          </ReactFlow>
        </div>
      )}
    </div>
  );
}

export function GenealogyTree(props: GenealogyTreeProps) {
  return (
    <ReactFlowProvider>
      <GenealogyTreeInner {...props} />
    </ReactFlowProvider>
  );
}
