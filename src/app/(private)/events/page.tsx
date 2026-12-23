'use client';

import { toast } from 'sonner';
import { useState } from 'react';
import { Plus, Users, Calendar } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import type { CalendarType } from '@/types/giapha';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState } from '@/components/ui/state-display';
import { rsvpEvent, listEvents, createEvent, listGenealogies } from '@/services/giapha';
import { Card, CardTitle, CardHeader, CardContent, CardDescription } from '@/components/ui/card';

export default function EventsPage() {
  const queryClient = useQueryClient();

  const [title, setTitle] = useState('');
  const [eventDay, setEventDay] = useState('');
  const [location, setLocation] = useState('');
  const [eventMonth, setEventMonth] = useState('');
  const [genealogyId, setGenealogyId] = useState('');
  const [calendar, setCalendar] = useState<CalendarType>('LUNAR');

  const { data: genealogies } = useQuery({
    queryKey: ['genealogies', 'events'],
    queryFn: () => listGenealogies({ limit: 50 }),
  });

  const activeId = genealogyId || genealogies?.items[0]?.id || '';

  const { isLoading, data: items = [] } = useQuery({
    enabled: Boolean(activeId),
    queryKey: ['events', activeId],
    queryFn: () => listEvents(activeId),
  });

  const createMutation = useMutation({
    onError: (err: Error) => toast.error(err.message),
    mutationFn: () =>
      createEvent({
        calendar,
        isRecurring: true,
        title: title.trim(),
        genealogyId: activeId,
        type: 'ANCESTOR_WORSHIP',
        location: location.trim() || undefined,
        eventDay: eventDay ? Number(eventDay) : undefined,
        eventMonth: eventMonth ? Number(eventMonth) : undefined,
      }),
    onSuccess: () => {
      toast.success('Đã tạo sự kiện');
      setTitle('');
      setLocation('');
      setEventDay('');
      setEventMonth('');
      void queryClient.invalidateQueries({ queryKey: ['events', activeId] });
    },
  });

  const rsvpMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'GOING' | 'MAYBE' | 'DECLINED' }) =>
      rsvpEvent(id, status),
    onSuccess: () => {
      toast.success('Đã cập nhật tham gia');
      void queryClient.invalidateQueries({ queryKey: ['events', activeId] });
    },
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Sự kiện & Giỗ tổ"
        icon={<Calendar className="size-5" />}
        description="Quản lý ngày giỗ, giỗ tổ, họp họ, lễ mừng thọ theo Dương lịch hoặc Âm lịch và xác nhận tham gia."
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
          placeholder="Tên sự kiện (vd: Giỗ tổ)"
          onChange={(e) => setTitle(e.target.value)}
        />
        <Input
          value={location}
          placeholder="Địa điểm"
          className="max-w-[160px]"
          onChange={(e) => setLocation(e.target.value)}
        />
        <select
          value={calendar}
          onChange={(e) => setCalendar(e.target.value as CalendarType)}
          className="border-input bg-background h-9 rounded-md border px-3 text-sm"
        >
          <option value="LUNAR">Âm lịch</option>
          <option value="SOLAR">Dương lịch</option>
        </select>
        <Input
          type="number"
          value={eventDay}
          placeholder="Ngày"
          className="max-w-[80px]"
          onChange={(e) => setEventDay(e.target.value)}
        />
        <Input
          type="number"
          value={eventMonth}
          placeholder="Tháng"
          className="max-w-[80px]"
          onChange={(e) => setEventMonth(e.target.value)}
        />
        <Button
          onClick={() => createMutation.mutate()}
          disabled={!activeId || !title.trim() || createMutation.isPending}
        >
          <Plus className="mr-1 size-4" /> Tạo
        </Button>
      </div>

      {isLoading ? (
        <div className="text-muted-foreground text-sm">Đang tải...</div>
      ) : items.length === 0 ? (
        <Card>
          <EmptyState title="Chưa có sự kiện nào" icon={<Calendar className="size-5" />} />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((ev) => (
            <Card key={ev.id}>
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="text-base">{ev.title}</CardTitle>
                  <Badge variant="outline">
                    {ev.eventDay && ev.eventMonth
                      ? `${ev.eventDay}/${ev.eventMonth} (${ev.calendar})`
                      : ev.type}
                  </Badge>
                </div>
                <CardDescription>{ev.location || 'Chưa rõ địa điểm'}</CardDescription>
              </CardHeader>
              <CardContent className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground flex items-center gap-1 text-xs">
                  <Users className="size-3.5" /> {ev._count?.participants ?? 0} phản hồi
                </span>
                <div className="flex gap-1.5">
                  <Button
                    size="sm"
                    onClick={() => rsvpMutation.mutate({ id: ev.id, status: 'GOING' })}
                  >
                    Tham gia
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => rsvpMutation.mutate({ id: ev.id, status: 'MAYBE' })}
                  >
                    Có thể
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
