'use client';

import Link from 'next/link';
import { toast } from 'sonner';
import { useState } from 'react';
import { useParams } from 'next/navigation';
import { Plus, Scale, Users, GitFork, BookOpen } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { createBranch, getGenealogy } from '@/services/giapha';
import { Card, CardTitle, CardHeader, CardContent, CardDescription } from '@/components/ui/card';

export default function GenealogyDetailPage() {
  const params = useParams<{ id: string }>();

  const queryClient = useQueryClient();

  const [branchCode, setBranchCode] = useState('');
  const [branchName, setBranchName] = useState('');

  const genealogyId = params.id;
  const { data: g, isLoading } = useQuery({
    enabled: Boolean(genealogyId),
    queryKey: ['genealogy', genealogyId],
    queryFn: () => getGenealogy(genealogyId),
  });

  const addBranchMutation = useMutation({
    onError: (err: Error) => toast.error(err.message || 'Không thể tạo nhánh'),
    mutationFn: () =>
      createBranch(genealogyId, {
        name: branchName.trim(),
        code: branchCode.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success('Đã tạo chi/nhánh mới');
      setBranchName('');
      setBranchCode('');
      void queryClient.invalidateQueries({ queryKey: ['genealogy', genealogyId] });
    },
  });

  if (isLoading) {
    return <div className="text-muted-foreground text-sm">Đang tải thông tin gia phả...</div>;
  }
  if (!g) {
    return (
      <div className="text-destructive text-sm">
        Không tìm thấy gia phả hoặc bạn không có quyền xem.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={g.name}
        icon={<BookOpen className="size-5" />}
        description={
          g.description ||
          `${g.originPlace ?? ''} • Quy tắc: ${g.defaultRuleSet?.name ?? 'Phổ thông Bắc Bộ'}`
        }
        actions={
          <div className="flex gap-2">
            <Button asChild variant="outline">
              <Link href={`/kinship?genealogyId=${g.id}`}>
                <Scale className="mr-1.5 size-4" /> Tra cứu vai vế
              </Link>
            </Button>
            <Button asChild>
              <Link href={`/genealogies/${g.id}/tree`}>
                <GitFork className="mr-1.5 size-4" /> Xem cây gia phả
              </Link>
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Cá nhân trong gia phả</CardDescription>
            <CardTitle className="text-2xl">{g._count?.persons ?? 0}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Chi / Nhánh</CardDescription>
            <CardTitle className="text-2xl">
              {g.branches?.length ?? g._count?.branches ?? 0}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Quan hệ hôn nhân</CardDescription>
            <CardTitle className="text-2xl">{g._count?.marriages ?? 0}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Quyền của bạn</CardDescription>
            <CardTitle className="text-2xl">
              <Badge className="text-sm" variant="secondary">
                {g.accessLevel ?? 'VIEW'}
              </Badge>
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Quản lý chi / nhánh</CardTitle>
          <CardDescription>
            Phân chia dòng họ thành các chi trưởng, chi thứ và phân nhánh.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-2">
            <Input
              value={branchName}
              className="max-w-xs"
              placeholder="Tên chi/nhánh (vd: Chi Trưởng)"
              onChange={(e) => setBranchName(e.target.value)}
            />
            <Input
              value={branchCode}
              className="max-w-[160px]"
              placeholder="Mã nhánh (CHI-1)"
              onChange={(e) => setBranchCode(e.target.value)}
            />
            <Button
              onClick={() => addBranchMutation.mutate()}
              disabled={!branchName.trim() || addBranchMutation.isPending}
            >
              <Plus className="mr-1.5 size-4" /> Thêm nhánh
            </Button>
          </div>

          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {(g.branches ?? []).map((b) => (
              <div key={b.id} className="flex items-center justify-between rounded-lg border p-3">
                <div>
                  <div className="text-sm font-medium">{b.name}</div>
                  {b.code && <div className="text-muted-foreground text-xs">{b.code}</div>}
                </div>
                <Badge variant="outline">
                  <Users className="mr-1 size-3" /> {b._count?.persons ?? 0}
                </Badge>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
