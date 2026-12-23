'use client';

import { toast } from 'sonner';
import { useState } from 'react';
import { Plus, Newspaper, MessageSquare } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState } from '@/components/ui/state-display';
import { listNews, createNewsPost, listGenealogies } from '@/services/giapha';
import { Card, CardTitle, CardHeader, CardContent, CardDescription } from '@/components/ui/card';

export default function CommunityPage() {
  const queryClient = useQueryClient();

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [genealogyId, setGenealogyId] = useState('');

  const { data: genealogies } = useQuery({
    queryKey: ['genealogies', 'community'],
    queryFn: () => listGenealogies({ limit: 50 }),
  });

  const activeId = genealogyId || genealogies?.items[0]?.id || '';

  const { data, isLoading } = useQuery({
    enabled: Boolean(activeId),
    queryKey: ['news', activeId],
    queryFn: () => listNews(activeId, { limit: 30 }),
  });

  const postMutation = useMutation({
    onError: (err: Error) => toast.error(err.message),
    mutationFn: () =>
      createNewsPost({ title: title.trim(), genealogyId: activeId, content: content.trim() }),
    onSuccess: () => {
      toast.success('Đã đăng bài viết');
      setTitle('');
      setContent('');
      void queryClient.invalidateQueries({ queryKey: ['news', activeId] });
    },
  });

  const items = data?.items ?? [];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Tin tức & Cộng đồng dòng họ"
        icon={<Newspaper className="size-5" />}
        description="Chia sẻ thông báo, bài viết lịch sử và thảo luận nội bộ dòng họ."
      />

      <Card>
        <CardContent className="grid gap-3 pt-6">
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
              className="flex-1"
              placeholder="Tiêu đề bài viết"
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <Input
            value={content}
            placeholder="Nội dung bài viết..."
            onChange={(e) => setContent(e.target.value)}
          />
          <div>
            <Button
              onClick={() => postMutation.mutate()}
              disabled={!activeId || !title.trim() || !content.trim() || postMutation.isPending}
            >
              <Plus className="mr-1 size-4" /> Đăng bài
            </Button>
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="text-muted-foreground text-sm">Đang tải...</div>
      ) : items.length === 0 ? (
        <Card>
          <EmptyState title="Chưa có bài viết nào" icon={<Newspaper className="size-5" />} />
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((post) => (
            <Card key={post.id}>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-base">{post.title}</CardTitle>
                  {post.isPinned && <Badge>Ghim</Badge>}
                </div>
                <CardDescription>
                  {post.author?.fullName || 'Thành viên'} •{' '}
                  {new Date(post.createdAt).toLocaleString('vi-VN')}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <p className="leading-relaxed">{post.content}</p>
                <div className="text-muted-foreground flex items-center gap-1 text-xs">
                  <MessageSquare className="size-3.5" /> {post._count?.comments ?? 0} bình luận
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
