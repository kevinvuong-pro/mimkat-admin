'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Scale, GitFork, Network, BookOpen, ExternalLink } from 'lucide-react';

import {
  getAccessLevelLabel,
  toFriendlyVietnameseError,
  getGenealogyVisibilityLabel,
} from '@/lib/giapha/vn-labels';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState, ErrorState } from '@/components/ui/state-display';
import { listGenealogies, listRelatedGenealogies } from '@/services/giapha';
import { FormField, SELECT_CLASS_NAME } from '@/components/giapha/giapha-shared';
import { Card, CardTitle, CardHeader, CardContent, CardDescription } from '@/components/ui/card';

export default function CrossGenealogyPage() {
  const [selectedSourceId, setSelectedSourceId] = useState('');

  const { data, error, isError, refetch, isLoading } = useQuery({
    queryKey: ['genealogies', 'cross'],
    queryFn: () => listGenealogies({ limit: 50 }),
  });

  const items = data?.items ?? [];
  const activeSourceId = selectedSourceId || items[0]?.id || '';

  const { data: relatedTargets = [], isLoading: loadingRelated } = useQuery({
    enabled: Boolean(activeSourceId),
    queryKey: ['related-genealogies', activeSourceId],
    queryFn: () => listRelatedGenealogies(activeSourceId),
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Kết nối gia phả Nội – Ngoại"
        icon={<Network className="size-5" />}
        description="Từ sổ gia phả bên nội đang xem, con cháu có thể mở sang sổ gia phả bên ngoại thông qua mẹ, bà nội hoặc cụ bà theo đúng nhánh huyết thống của mình và trong phạm vi quyền được cấp."
        actions={
          <Button asChild>
            <Link href="/kinship">
              <Scale className="size-4" />
              Tra cứu vai vế liên dòng họ
            </Link>
          </Button>
        }
      />

      {items.length > 0 && (
        <Card className="border-t-primary border-t-4">
          <CardHeader>
            <CardTitle className="text-base">
              Các dòng họ bên ngoại / liên kết từ sổ gia phả đang chọn
            </CardTitle>
            <CardDescription className="text-xs sm:text-sm">
              Hệ thống kiểm tra chặt chẽ quan hệ mẹ – con theo từng cuộc hôn nhân (tránh mở nhầm
              sang dòng họ của người vợ khác khi ông/cha có nhiều vợ).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
              <FormField htmlFor="source-genealogy" label="Chọn sổ gia phả nguồn (Bên nội)">
                <select
                  id="source-genealogy"
                  value={activeSourceId}
                  className={SELECT_CLASS_NAME}
                  onChange={(e) => setSelectedSourceId(e.target.value)}
                >
                  {items.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </FormField>
              <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
                <Badge variant="secondary" className="h-9 px-3 text-xs font-medium">
                  {loadingRelated
                    ? 'Đang kiểm tra cầu nối...'
                    : `${relatedTargets.length} dòng họ liên kết`}
                </Badge>
                {activeSourceId && (
                  <Button asChild variant="outline">
                    <Link href={`/genealogies/${activeSourceId}/tree`}>
                      <GitFork className="size-4" />
                      Xem cây sổ nguồn
                    </Link>
                  </Button>
                )}
              </div>
            </div>

            {loadingRelated ? (
              <div className="text-muted-foreground py-3 text-sm">
                Đang kiểm tra các cầu nối dòng họ bên ngoại...
              </div>
            ) : relatedTargets.length === 0 ? (
              <div className="bg-muted/35 text-muted-foreground rounded-xl border p-3.5 text-sm">
                Chưa có gia phả bên ngoại hoặc dòng họ liên kết nào được phép mở từ sổ gia phả này.
              </div>
            ) : (
              <div
                className={relatedTargets.length > 1 ? 'grid gap-3 md:grid-cols-2' : 'grid gap-3'}
              >
                {relatedTargets.map((target) => (
                  <div
                    key={`${target.connectorPersonId}-${target.genealogyId}`}
                    className="bg-muted/25 flex flex-col justify-between gap-2.5 rounded-xl border p-3.5 sm:flex-row sm:items-center"
                  >
                    <div className="space-y-1">
                      <div className="text-sm font-semibold">{target.genealogyName}</div>
                      <div className="text-muted-foreground text-xs">
                        Kết nối qua:{' '}
                        <strong className="text-foreground">{target.connectorName}</strong>
                      </div>
                      <Badge className="text-xs" variant="secondary">
                        Quyền của bạn: {getAccessLevelLabel(target.accessLevel)}
                      </Badge>
                    </div>
                    <Button asChild size="sm" className="shrink-0">
                      <Link href={`/genealogies/${target.genealogyId}/tree`}>
                        <ExternalLink className="size-3.5" />
                        Mở gia phả dòng họ
                      </Link>
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {isLoading ? (
        <Card>
          <CardContent className="text-muted-foreground py-10 text-center text-sm">
            Đang tải danh sách sổ gia phả...
          </CardContent>
        </Card>
      ) : isError ? (
        <ErrorState
          retryLabel="Thử tải lại"
          onRetry={() => void refetch()}
          title="Không thể tải danh sách gia phả liên quan"
          description={toFriendlyVietnameseError(error, 'Vui lòng kiểm tra kết nối và thử lại.')}
        />
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Network className="size-5" />}
            title="Bạn chưa có sổ gia phả nào được cấp quyền xem"
            description="Hãy liên hệ Trưởng ban gia phả dòng họ của bạn để được mời vào sổ phả."
          />
        </Card>
      ) : (
        <div className="space-y-3">
          <h2 className="text-foreground text-base font-semibold">
            Tất cả sổ gia phả bạn đang được quyền xem ({items.length})
          </h2>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {items.map((g) => (
              <Card key={g.id} className="flex flex-col justify-between">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="flex items-center gap-2 text-base font-semibold">
                      <BookOpen className="text-primary size-4 shrink-0" />
                      {g.name}
                    </CardTitle>
                    <Badge variant="outline" className="shrink-0 text-xs">
                      {getGenealogyVisibilityLabel(g.visibility)}
                    </Badge>
                  </div>
                  <CardDescription className="text-xs">
                    {g._count?.persons ?? 0} tộc nhân • {g._count?.branches ?? 0} chi / nhánh
                  </CardDescription>
                </CardHeader>
                <CardContent className="grid grid-cols-2 gap-2 pt-0">
                  <Button asChild size="sm" variant="outline">
                    <Link href={`/genealogies/${g.id}/tree`}>
                      <GitFork className="size-3.5" />
                      Phả đồ bên nội
                    </Link>
                  </Button>
                  <Button asChild size="sm" variant="secondary">
                    <Link href={`/genealogies/${g.id}/graph`}>
                      <Network className="size-3.5" />
                      Sơ đồ quan hệ
                    </Link>
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
