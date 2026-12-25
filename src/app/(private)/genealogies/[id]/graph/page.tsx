'use client';

import Link from 'next/link';
import { Suspense, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useParams, useSearchParams } from 'next/navigation';
import { User, Scale, GitFork, Network, ArrowLeft } from 'lucide-react';

import {
  Table,
  TableRow,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
} from '@/components/ui/table';
import {
  getGenderLabel,
  getGraphEdgeLabel,
  formatPersonLifespan,
  getVerificationLabel,
  toFriendlyVietnameseError,
} from '@/lib/giapha/vn-labels';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState, ErrorState } from '@/components/ui/state-display';
import { FormField, SELECT_CLASS_NAME } from '@/components/giapha/giapha-shared';
import { getGenealogy, getRelationshipGraph, listGenealogyPersons } from '@/services/giapha';
import { Card, CardTitle, CardHeader, CardContent, CardDescription } from '@/components/ui/card';

function GenealogyGraphContent() {
  const params = useParams<{ id: string }>();

  const searchParams = useSearchParams();

  const [depth, setDepth] = useState(2);
  const [includeCross, setIncludeCross] = useState(false);
  const [centerPersonId, setCenterPersonId] = useState(searchParams.get('centerPersonId') ?? '');

  const genealogyId = params.id;

  const { data: genealogy } = useQuery({
    enabled: Boolean(genealogyId),
    queryKey: ['genealogy', genealogyId],
    queryFn: () => getGenealogy(genealogyId),
  });

  const { data: personsData } = useQuery({
    enabled: Boolean(genealogyId),
    queryKey: ['genealogy-persons', genealogyId, 'graph-select'],
    queryFn: () => listGenealogyPersons(genealogyId, { limit: 100 }),
  });

  const {
    error,
    isError,
    refetch,
    isLoading,
    data: graph,
  } = useQuery({
    enabled: Boolean(centerPersonId),
    queryKey: ['relationship-graph', genealogyId, centerPersonId, depth, includeCross],
    queryFn: () =>
      getRelationshipGraph(centerPersonId, {
        depth,
        genealogyId,
        includeCrossGenealogy: includeCross,
      }),
  });

  const gpItems = personsData?.items ?? [];
  const nodeName = (id: string) =>
    graph?.nodes.find((n) => n.id === id)?.fullName ??
    gpItems.find((gp) => gp.personId === id)?.person.fullName ??
    'Cá nhân liên quan';

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        icon={<Network className="size-5" />}
        title={
          genealogy ? `Sơ đồ quan hệ mở rộng — ${genealogy.name}` : 'Sơ đồ quan hệ gia đình mở rộng'
        }
        description="Xem đầy đủ cha mẹ, vợ chồng, anh chị em và con cháu của cả con trai lẫn con gái xoay quanh một người được chọn (không làm thay đổi phả đồ truyền thống bên nội)."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline">
              <Link href={`/genealogies/${genealogyId}/tree`}>
                <GitFork className="size-4" />
                Xem phả đồ bên nội
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href={`/genealogies/${genealogyId}`}>
                <ArrowLeft className="size-4" />
                Về sổ gia phả
              </Link>
            </Button>
          </div>
        }
      />

      <Card className="py-4">
        <CardContent className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-[1fr_240px_auto] lg:items-end">
          <FormField
            htmlFor="graph-center"
            label="Chọn người cần xem quan hệ"
            hint="Hệ thống sẽ liệt kê những người thân kết nối quanh cá nhân này."
          >
            <select
              id="graph-center"
              value={centerPersonId}
              className={SELECT_CLASS_NAME}
              onChange={(e) => setCenterPersonId(e.target.value)}
            >
              <option value="">-- Chọn một cá nhân trong sổ phả --</option>
              {gpItems.map((gp) => (
                <option key={gp.personId} value={gp.personId}>
                  {gp.localName || gp.person.fullName}
                  {gp.generationIndex !== null && gp.generationIndex !== undefined
                    ? ` (Đời thứ ${gp.generationIndex})`
                    : ''}
                </option>
              ))}
            </select>
          </FormField>

          <FormField
            htmlFor="graph-depth"
            label="Phạm vi mở rộng"
            hint="1 bước: cha mẹ, vợ chồng, con; 2–3 bước: ông bà, chú bác, cháu..."
          >
            <select
              value={depth}
              id="graph-depth"
              className={SELECT_CLASS_NAME}
              onChange={(e) => setDepth(Number(e.target.value))}
            >
              <option value={1}>Gần nhất (1 bước quan hệ)</option>
              <option value={2}>Mở rộng vừa (2 bước quan hệ)</option>
              <option value={3}>Mở rộng xa (3 bước quan hệ)</option>
            </select>
          </FormField>

          <div className="flex items-center sm:col-span-2 lg:col-span-1 lg:pb-2">
            <label className="text-foreground flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={includeCross}
                className="accent-primary size-4 rounded"
                onChange={(e) => setIncludeCross(e.target.checked)}
              />
              Bao gồm họ hàng ở các gia phả liên kết được phép xem
            </label>
          </div>
        </CardContent>
      </Card>

      {!centerPersonId ? (
        <Card>
          <EmptyState
            icon={<Network className="size-5" />}
            title="Vui lòng chọn một cá nhân ở ô phía trên"
            description="Sau khi chọn, danh sách người thân và các mối liên hệ huyết thống, hôn nhân quanh người đó sẽ hiển thị rõ ràng tại đây."
          />
        </Card>
      ) : isLoading ? (
        <Card>
          <CardContent className="text-muted-foreground py-10 text-center text-sm">
            Đang tổng hợp sơ đồ mối quan hệ...
          </CardContent>
        </Card>
      ) : isError ? (
        <ErrorState
          retryLabel="Thử tải lại"
          onRetry={() => void refetch()}
          title="Không thể tải sơ đồ quan hệ"
          description={toFriendlyVietnameseError(
            error,
            'Bạn chưa có quyền xem thông tin quan hệ của cá nhân này.',
          )}
        />
      ) : !graph || graph.nodes.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Network className="size-5" />}
            title="Chưa ghi nhận mối quan hệ nào quanh cá nhân này"
            description="Bạn có thể bổ sung quan hệ Cha mẹ – Con hoặc Hôn nhân trong trang Sổ chi tiết gia phả."
          />
        </Card>
      ) : (
        <div className="grid gap-5 xl:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Những người thân trong phạm vi ({graph.nodes.length} người)
              </CardTitle>
              <CardDescription className="text-xs sm:text-sm">
                Cá nhân làm mốc:{' '}
                <strong className="text-foreground">{nodeName(graph.centerPersonId)}</strong>
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="px-4">Họ và tên</TableHead>
                    <TableHead className="px-4">Giới tính & Năm sinh</TableHead>
                    <TableHead className="px-4 text-right">Thao tác</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {graph.nodes.map((n) => {
                    const isCenter = n.id === graph.centerPersonId;
                    return (
                      <TableRow key={n.id} className={isCenter ? 'bg-primary/5' : undefined}>
                        <TableCell className="px-4 text-sm font-medium">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link href={`/persons/${n.id}`} className="hover:underline">
                              {n.fullName}
                            </Link>
                            {isCenter && <Badge>Người đang chọn</Badge>}
                          </div>
                        </TableCell>
                        <TableCell className="text-muted-foreground px-4 text-xs sm:text-sm">
                          {getGenderLabel(n.gender)} • {formatPersonLifespan(n)}
                        </TableCell>
                        <TableCell className="px-4 text-right">
                          <div className="flex justify-end gap-1.5">
                            <Button asChild size="sm" variant="outline">
                              <Link href={`/persons/${n.id}`}>
                                <User className="size-3.5" />
                                Hồ sơ
                              </Link>
                            </Button>
                            {!isCenter && (
                              <Button asChild size="sm" variant="secondary">
                                <Link
                                  href={`/kinship?genealogyId=${genealogyId}&personAId=${n.id}&personBId=${graph.centerPersonId}`}
                                >
                                  <Scale className="size-3.5" />
                                  Vai vế
                                </Link>
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Chi tiết các mối liên hệ ({graph.edges.length} liên kết)
              </CardTitle>
              <CardDescription className="text-xs sm:text-sm">
                Liệt kê từng mối quan hệ huyết thống, hôn nhân và anh chị em giữa các cá nhân.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="px-4">Từ cá nhân → Tới cá nhân</TableHead>
                    <TableHead className="px-4">Mối quan hệ</TableHead>
                    <TableHead className="px-4">Xác thực</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {graph.edges.map((e) => (
                    <TableRow key={e.id}>
                      <TableCell className="px-4 text-sm whitespace-normal">
                        <strong>{nodeName(e.source)}</strong>
                        <span className="text-muted-foreground mx-1.5">→</span>
                        <strong>{nodeName(e.target)}</strong>
                      </TableCell>
                      <TableCell className="px-4">
                        <Badge variant="secondary" className="text-xs font-medium">
                          {getGraphEdgeLabel(e.kind, e.label)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground px-4 text-xs">
                        {getVerificationLabel(e.status)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

export default function GenealogyGraphPage() {
  return (
    <Suspense
      fallback={
        <div className="text-muted-foreground py-10 text-center text-sm">
          Đang mở sơ đồ quan hệ...
        </div>
      }
    >
      <GenealogyGraphContent />
    </Suspense>
  );
}
