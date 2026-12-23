'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Heart, Scale, GitFork, ArrowLeft, ChevronDown, ChevronRight } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { getTraditionalTree } from '@/services/giapha';
import { Card, CardContent } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import type { TraditionalTreeNode } from '@/types/giapha';
import { EmptyState } from '@/components/ui/state-display';

function TreeNodeCard({
  node,
  depth = 0,
  genealogyId,
}: {
  depth?: number;
  genealogyId: string;
  node: TraditionalTreeNode;
}) {
  const [expanded, setExpanded] = useState(depth < 3);

  const hasChildren = node.children.length > 0;
  const years =
    node.birthYear || node.deathYear
      ? `${node.birthYear ?? '?'} – ${node.deathYear ?? (node.livingStatus === 'ALIVE' ? 'nay' : '?')}`
      : 'Chưa rõ năm sinh';

  return (
    <div className="flex flex-col gap-2">
      <div
        className={`bg-card flex flex-col gap-2 rounded-xl border p-3.5 shadow-xs ${
          node.isLeafInTraditionalView ? 'border-dashed opacity-95' : 'border-primary/25'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {hasChildren && !node.isLeafInTraditionalView ? (
              <button
                type="button"
                aria-label="Mở rộng/Thu gọn"
                onClick={() => setExpanded((v) => !v)}
                className="hover:bg-accent rounded p-0.5"
              >
                {expanded ? (
                  <ChevronDown className="size-4" />
                ) : (
                  <ChevronRight className="size-4" />
                )}
              </button>
            ) : (
              <span className="inline-block w-5" />
            )}
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold">{node.fullName}</span>
                {node.generationIndex !== null && (
                  <Badge variant="secondary" className="text-[11px]">
                    Đời {node.generationIndex}
                  </Badge>
                )}
                {node.branchName && (
                  <Badge variant="outline" className="text-[11px]">
                    {node.branchName}
                  </Badge>
                )}
                {node.isLeafInTraditionalView && (
                  <Badge variant="outline" className="text-[11px]">
                    Nút lá (con gái)
                  </Badge>
                )}
                {node.livingStatus === 'DECEASED' && (
                  <Badge variant="secondary" className="text-[11px]">
                    Đã mất
                  </Badge>
                )}
              </div>
              <div className="text-muted-foreground text-xs">
                {years}
                {node.birthOrderInFamily ? ` • Thứ ${node.birthOrderInFamily}` : ''}
                {node.branchRole ? ` • ${node.branchRole}` : ''}
              </div>
            </div>
          </div>

          <Button asChild size="sm" variant="ghost">
            <Link href={`/kinship?genealogyId=${genealogyId}&personAId=${node.personId}`}>
              <Scale className="mr-1 size-3.5" /> Xem vai vế
            </Link>
          </Button>
        </div>

        {node.spouses.length > 0 && (
          <div className="ml-7 flex flex-wrap gap-2">
            {node.spouses.map((s) => (
              <div
                key={s.marriageId}
                className="bg-muted/50 flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs"
              >
                <Heart className="size-3 text-rose-500" />
                <span className="font-medium">{s.fullName}</span>
                {s.marriageOrder ? (
                  <span className="text-muted-foreground">(Đời vợ/chồng #{s.marriageOrder})</span>
                ) : null}
                <Badge variant="outline" className="text-[10px]">
                  {s.childrenIds.length} con
                </Badge>
              </div>
            ))}
          </div>
        )}
      </div>

      {hasChildren && expanded && !node.isLeafInTraditionalView && (
        <div className="border-border ml-5 flex flex-col gap-2 border-l pl-4">
          {node.children.map((child) => (
            <TreeNodeCard
              node={child}
              depth={depth + 1}
              key={child.personId}
              genealogyId={genealogyId}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function GenealogyTreePage() {
  const params = useParams<{ id: string }>();

  const genealogyId = params.id;

  const { data, isLoading } = useQuery({
    enabled: Boolean(genealogyId),
    queryKey: ['traditional-tree', genealogyId],
    queryFn: () => getTraditionalTree(genealogyId),
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Cây gia phả truyền thống"
        icon={<GitFork className="size-5" />}
        description="Hiển thị phân thế hệ, chi/nhánh, đa vợ/nhiều cuộc hôn nhân. Con gái hiển thị nút lá trên cây truyền thống nhưng vẫn lưu đầy đủ dữ liệu trong hệ thống."
        actions={
          <Button asChild variant="outline">
            <Link href={`/genealogies/${genealogyId}`}>
              <ArrowLeft className="mr-1.5 size-4" /> Quay lại gia phả
            </Link>
          </Button>
        }
      />

      {isLoading ? (
        <div className="text-muted-foreground text-sm">Đang dựng cây gia phả...</div>
      ) : !data || data.roots.length === 0 ? (
        <Card>
          <EmptyState
            title="Chưa có dữ liệu cây gia phả"
            icon={<GitFork className="size-5" />}
            description="Hãy thêm thành viên và quan hệ cha mẹ - con vào gia phả này."
          />
        </Card>
      ) : (
        <Card>
          <CardContent className="flex flex-col gap-4 pt-6">
            <div className="text-muted-foreground text-xs">
              Tổng số cá nhân trong gia phả:{' '}
              <strong className="text-foreground">{data.totalPersons}</strong>
            </div>
            {data.roots.map((root) => (
              <TreeNodeCard node={root} key={root.personId} genealogyId={genealogyId} />
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
