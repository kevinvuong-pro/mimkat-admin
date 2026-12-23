'use client';

import { toast } from 'sonner';
import { useState } from 'react';
import { Plus, FolderOpen } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState } from '@/components/ui/state-display';
import { listAlbums, createAlbum, listGenealogies } from '@/services/giapha';
import { Card, CardTitle, CardHeader, CardDescription } from '@/components/ui/card';

export default function ArchivePage() {
  const queryClient = useQueryClient();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [genealogyId, setGenealogyId] = useState('');

  const { data: genealogies } = useQuery({
    queryKey: ['genealogies', 'archive'],
    queryFn: () => listGenealogies({ limit: 50 }),
  });

  const activeId = genealogyId || genealogies?.items[0]?.id || '';

  const { isLoading, data: items = [] } = useQuery({
    enabled: Boolean(activeId),
    queryKey: ['albums', activeId],
    queryFn: () => listAlbums(activeId),
  });

  const addMutation = useMutation({
    onError: (err: Error) => toast.error(err.message),
    mutationFn: () =>
      createAlbum({
        title: title.trim(),
        genealogyId: activeId,
        description: description.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success('Đã tạo album lưu trữ');
      setTitle('');
      setDescription('');
      void queryClient.invalidateQueries({ queryKey: ['albums', activeId] });
    },
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Lưu trữ & Album tài liệu"
        icon={<FolderOpen className="size-5" />}
        description="Quản lý album ảnh dòng họ, gia phả số hóa và tài liệu lịch sử được bảo vệ bằng Signed URL ngắn hạn."
      />

      <div className="flex flex-wrap gap-2">
        <select
          value={activeId}
          onChange={(e) => setGenealogyId(e.target.value)}
          className="border-input bg-background h-9 rounded-md border px-3 text-sm"
        >
          {(genealogies?.items ?? []).map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>
        <Input
          value={title}
          className="max-w-xs"
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Tên album (vd: Gia phả chữ Hán 1920)"
        />
        <Input
          placeholder="Mô tả"
          value={description}
          className="max-w-xs"
          onChange={(e) => setDescription(e.target.value)}
        />
        <Button
          onClick={() => addMutation.mutate()}
          disabled={!activeId || !title.trim() || addMutation.isPending}
        >
          <Plus className="mr-1 size-4" /> Tạo album
        </Button>
      </div>

      {isLoading ? (
        <div className="text-muted-foreground text-sm">Đang tải...</div>
      ) : items.length === 0 ? (
        <Card>
          <EmptyState title="Chưa có album lưu trữ nào" icon={<FolderOpen className="size-5" />} />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {items.map((album) => (
            <Card key={album.id}>
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="text-base">{album.title}</CardTitle>
                  <Badge variant="outline">{album.visibility}</Badge>
                </div>
                <CardDescription>
                  {album.description || 'Không có mô tả'} • {album._count?.media ?? 0} tệp
                </CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
