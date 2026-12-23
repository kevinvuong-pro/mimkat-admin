'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Scale, GitFork, Network, BookOpen } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { listGenealogies } from '@/services/giapha';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState } from '@/components/ui/state-display';
import { Card, CardTitle, CardHeader, CardContent, CardDescription } from '@/components/ui/card';

export default function CrossGenealogyPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['genealogies', 'cross'],
    queryFn: () => listGenealogies({ limit: 50 }),
  });

  const items = data?.items ?? [];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Tổng quan liên gia phả"
        icon={<Network className="size-5" />}
        description="Xem tất cả gia phả (bên nội, bên ngoại, thông gia) mà tài khoản của bạn được phép truy cập. Quan hệ huyết thống không tự động cấp quyền xem."
        actions={
          <Button asChild>
            <Link href="/kinship">
              <Scale className="mr-1.5 size-4" /> Tra cứu vai vế liên gia phả
            </Link>
          </Button>
        }
      />

      {isLoading ? (
        <div className="text-muted-foreground text-sm">Đang tải...</div>
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Network className="size-5" />}
            title="Bạn chưa có quyền truy cập gia phả nào"
          />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {items.map((g) => (
            <Card key={g.id}>
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <BookOpen className="size-4" /> {g.name}
                  </CardTitle>
                  <Badge variant="outline">{g.visibility}</Badge>
                </div>
                <CardDescription>
                  {g._count?.persons ?? 0} cá nhân • {g._count?.branches ?? 0} chi/nhánh
                </CardDescription>
              </CardHeader>
              <CardContent className="flex gap-2">
                <Button asChild size="sm" variant="outline" className="flex-1">
                  <Link href={`/genealogies/${g.id}/tree`}>
                    <GitFork className="mr-1 size-3.5" /> Cây
                  </Link>
                </Button>
                <Button asChild size="sm" className="flex-1">
                  <Link href={`/genealogies/${g.id}/graph`}>
                    <Network className="mr-1 size-3.5" /> Đồ thị
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
