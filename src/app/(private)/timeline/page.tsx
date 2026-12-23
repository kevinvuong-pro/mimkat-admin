'use client';

import { toast } from 'sonner';
import { useState } from 'react';
import { Plus, Clock } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState } from '@/components/ui/state-display';
import { Card, CardTitle, CardHeader, CardDescription } from '@/components/ui/card';
import { listTimeline, listGenealogies, createTimelineEvent } from '@/services/giapha';

export default function TimelinePage() {
  const queryClient = useQueryClient();

  const [title, setTitle] = useState('');
  const [eventYear, setEventYear] = useState('');
  const [description, setDescription] = useState('');
  const [genealogyId, setGenealogyId] = useState('');

  const { data: genealogies } = useQuery({
    queryKey: ['genealogies', 'content'],
    queryFn: () => listGenealogies({ limit: 50 }),
  });

  const activeId = genealogyId || genealogies?.items[0]?.id || '';

  const { isLoading, data: items = [] } = useQuery({
    enabled: Boolean(activeId),
    queryKey: ['timeline', activeId],
    queryFn: () => listTimeline(activeId),
  });

  const addMutation = useMutation({
    onError: (err: Error) => toast.error(err.message),
    mutationFn: () =>
      createTimelineEvent({
        title: title.trim(),
        genealogyId: activeId,
        description: description.trim() || undefined,
        eventYear: eventYear ? Number(eventYear) : undefined,
      }),
    onSuccess: () => {
      toast.success('Đã thêm mốc lịch sử');
      setTitle('');
      setEventYear('');
      setDescription('');
      void queryClient.invalidateQueries({ queryKey: ['timeline', activeId] });
    },
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Dòng thời gian dòng họ"
        icon={<Clock className="size-5" />}
        description="Lưu giữ các mốc lịch sử cá nhân, gia đình và sự phát triển dòng họ theo Âm–Dương lịch."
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
          placeholder="Tiêu đề mốc lịch sử"
          onChange={(e) => setTitle(e.target.value)}
        />
        <Input
          type="number"
          placeholder="Năm"
          value={eventYear}
          className="max-w-[120px]"
          onChange={(e) => setEventYear(e.target.value)}
        />
        <Input
          value={description}
          className="max-w-xs"
          placeholder="Mô tả ngắn"
          onChange={(e) => setDescription(e.target.value)}
        />
        <Button
          onClick={() => addMutation.mutate()}
          disabled={!activeId || !title.trim() || addMutation.isPending}
        >
          <Plus className="mr-1 size-4" /> Thêm
        </Button>
      </div>

      {isLoading ? (
        <div className="text-muted-foreground text-sm">Đang tải...</div>
      ) : items.length === 0 ? (
        <Card>
          <EmptyState title="Chưa có mốc thời gian nào" icon={<Clock className="size-5" />} />
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <Card key={item.id}>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-base">{item.title}</CardTitle>
                  <Badge variant="outline">
                    {item.eventYear ?? item.dateText ?? 'Chưa rõ'} ({item.calendar})
                  </Badge>
                </div>
                {item.description && <CardDescription>{item.description}</CardDescription>}
              </CardHeader>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
