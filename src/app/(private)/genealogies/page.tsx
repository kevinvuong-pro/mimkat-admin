'use client';

import Link from 'next/link';
import { toast } from 'sonner';
import { useState } from 'react';
import { Plus, Users, GitFork, BookOpen, ArrowRight } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import type { GenealogyVisibility } from '@/types/giapha';
import { EmptyState } from '@/components/ui/state-display';
import { createGenealogy, listGenealogies } from '@/services/giapha';
import { Card, CardTitle, CardHeader, CardContent, CardDescription } from '@/components/ui/card';

export default function GenealogiesPage() {
  const queryClient = useQueryClient();

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [search, setSearch] = useState('');
  const [surname, setSurname] = useState('');
  const [originPlace, setOriginPlace] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [visibility, setVisibility] = useState<GenealogyVisibility>('PRIVATE');

  const { data, isLoading } = useQuery({
    queryKey: ['genealogies', search],
    queryFn: () => listGenealogies({ limit: 50, search: search || undefined }),
  });

  const createMutation = useMutation({
    onError: (err: Error) => toast.error(err.message || 'Không thể tạo gia phả'),
    mutationFn: () =>
      createGenealogy({
        visibility,
        name: name.trim(),
        slug: slug.trim(),
        surname: surname.trim() || undefined,
        originPlace: originPlace.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success('Đã tạo gia phả mới');
      setShowCreate(false);
      setName('');
      setSlug('');
      setSurname('');
      setOriginPlace('');
      void queryClient.invalidateQueries({ queryKey: ['genealogies'] });
    },
  });

  const items = data?.items ?? [];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Danh sách gia phả"
        icon={<BookOpen className="size-5" />}
        description="Quản lý đa gia phả, phân nhánh, thành viên và quyền truy cập liên dòng họ."
        actions={
          <Button onClick={() => setShowCreate((v) => !v)}>
            <Plus className="mr-1.5 size-4" />
            Tạo gia phả
          </Button>
        }
      />

      {showCreate && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Tạo gia phả mới</CardTitle>
            <CardDescription>
              Mỗi gia phả có dữ liệu, nhánh và quyền truy cập độc lập.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Tên gia phả (vd: Gia phả họ Nguyễn)"
            />
            <Input
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="Định danh slug (vd: ho-nguyen-nam-dinh)"
            />
            <Input
              value={surname}
              placeholder="Dòng họ (vd: Nguyễn)"
              onChange={(e) => setSurname(e.target.value)}
            />
            <Input
              value={originPlace}
              placeholder="Quê quán gốc"
              onChange={(e) => setOriginPlace(e.target.value)}
            />
            <select
              value={visibility}
              onChange={(e) => setVisibility(e.target.value as GenealogyVisibility)}
              className="border-input bg-background h-9 rounded-md border px-3 text-sm"
            >
              <option value="PRIVATE">Riêng tư (PRIVATE)</option>
              <option value="UNLISTED">Không công khai (UNLISTED)</option>
              <option value="PUBLIC">Công khai (PUBLIC)</option>
            </select>
            <Button
              onClick={() => createMutation.mutate()}
              disabled={!name.trim() || !slug.trim() || createMutation.isPending}
            >
              {createMutation.isPending ? 'Đang tạo...' : 'Lưu gia phả'}
            </Button>
          </CardContent>
        </Card>
      )}

      <div className="flex max-w-sm gap-2">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Tìm theo tên, dòng họ, quê quán..."
        />
      </div>

      {isLoading ? (
        <div className="text-muted-foreground text-sm">Đang tải danh sách gia phả...</div>
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            title="Chưa có gia phả nào"
            icon={<BookOpen className="size-5" />}
            description="Hãy tạo gia phả đầu tiên hoặc yêu cầu quản trị viên cấp quyền truy cập."
          />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {items.map((g) => (
            <Card key={g.id} className="flex flex-col justify-between">
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="text-base">{g.name}</CardTitle>
                  <Badge variant="outline">{g.visibility}</Badge>
                </div>
                <CardDescription>
                  {[g.surname ? `Họ ${g.surname}` : null, g.originPlace]
                    .filter(Boolean)
                    .join(' • ') || g.slug}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <div className="text-muted-foreground flex flex-wrap gap-4 text-xs">
                  <span className="flex items-center gap-1">
                    <Users className="size-3.5" /> {g._count?.persons ?? 0} cá nhân
                  </span>
                  <span className="flex items-center gap-1">
                    <GitFork className="size-3.5" /> {g._count?.branches ?? 0} chi/nhánh
                  </span>
                </div>
                <div className="flex gap-2">
                  <Button asChild size="sm" variant="default" className="flex-1">
                    <Link href={`/genealogies/${g.id}`}>
                      Chi tiết <ArrowRight className="ml-1 size-3.5" />
                    </Link>
                  </Button>
                  <Button asChild size="sm" variant="outline">
                    <Link href={`/genealogies/${g.id}/tree`}>Cây gia phả</Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
