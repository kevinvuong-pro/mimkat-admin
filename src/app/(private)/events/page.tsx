'use client';

import {
  Plus,
  Check,
  Users,
  MapPin,
  Pencil,
  Trash2,
  XCircle,
  Calendar,
  HelpCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import {
  rsvpEvent,
  listEvents,
  createEvent,
  deleteEvent,
  updateEvent,
  listGenealogies,
} from '@/services/giapha';
import {
  Sheet,
  SheetTitle,
  SheetFooter,
  SheetHeader,
  SheetContent,
  SheetDescription,
} from '@/components/ui/sheet';
import {
  EVENT_TYPE_LABELS,
  getEventTypeLabel,
  formatTraditionalDate,
  toFriendlyVietnameseError,
} from '@/lib/giapha/vn-labels';
import {
  FormField,
  SELECT_CLASS_NAME,
  ConfirmActionButton,
} from '@/components/giapha/giapha-shared';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { hasPermission } from '@/lib/auth/permissions';
import { PageHeader } from '@/components/ui/page-header';
import type { CalendarType, ClanEventItem } from '@/types/giapha';
import { EmptyState, ErrorState } from '@/components/ui/state-display';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';
import { Card, CardTitle, CardHeader, CardContent, CardDescription } from '@/components/ui/card';

export default function EventsPage() {
  const queryClient = useQueryClient();

  const [title, setTitle] = useState('');
  const [eventDay, setEventDay] = useState('');
  const [location, setLocation] = useState('');
  const [eventMonth, setEventMonth] = useState('');
  const [openSheet, setOpenSheet] = useState(false);
  const [description, setDescription] = useState('');
  const [genealogyId, setGenealogyId] = useState('');
  const [isRecurring, setIsRecurring] = useState(true);
  const [eventType, setEventType] = useState('ANCESTOR_WORSHIP');
  const [calendar, setCalendar] = useState<CalendarType>('LUNAR');
  const [editingItem, setEditingItem] = useState<null | ClanEventItem>(null);

  const { data: genealogies } = useQuery({
    queryKey: ['genealogies', 'events'],
    queryFn: () => listGenealogies({ limit: 50 }),
  });

  const permissions = useCurrentUserStore((s) => s.currentUser?.permissions) ?? [];
  const clanList = genealogies?.items ?? [];
  const activeId = genealogyId || clanList[0]?.id || '';
  const activeGenealogy = clanList.find((g) => g.id === activeId);
  const canEdit =
    activeGenealogy?.myMembership?.role === 'ADMIN' &&
    hasPermission(permissions, 'content', 'manage');
  const canRsvp = hasPermission(permissions, 'content', 'rsvp');

  const {
    error,
    isError,
    refetch,
    isLoading,
    data: items = [],
  } = useQuery({
    enabled: Boolean(activeId),
    queryKey: ['events', activeId],
    queryFn: () => listEvents(activeId),
  });

  const resetForm = () => {
    setTitle('');
    setLocation('');
    setEventDay('');
    setEventMonth('');
    setDescription('');
    setIsRecurring(true);
    setCalendar('LUNAR');
    setEventType('ANCESTOR_WORSHIP');
    setEditingItem(null);
  };

  const openCreateSheet = () => {
    resetForm();
    setOpenSheet(true);
  };

  const openEditSheet = (ev: ClanEventItem) => {
    setEditingItem(ev);
    setTitle(ev.title);
    setEventType(ev.type);
    setCalendar(ev.calendar);
    setEventDay(ev.eventDay != null ? String(ev.eventDay) : '');
    setEventMonth(ev.eventMonth != null ? String(ev.eventMonth) : '');
    setLocation(ev.location ?? '');
    setIsRecurring(ev.isRecurring);
    setDescription(ev.description ?? '');
    setOpenSheet(true);
  };

  const saveMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể lưu lịch Giỗ / Sự kiện.')),
    mutationFn: () => {
      if (editingItem) {
        return updateEvent(editingItem.id, {
          calendar,
          isRecurring,
          type: eventType,
          title: title.trim(),
          location: location.trim() || null,
          description: description.trim() || null,
          eventDay: eventDay ? Number(eventDay) : null,
          eventMonth: eventMonth ? Number(eventMonth) : null,
        });
      }
      return createEvent({
        calendar,
        isRecurring,
        type: eventType,
        title: title.trim(),
        genealogyId: activeId,
        location: location.trim() || undefined,
        description: description.trim() || undefined,
        eventDay: eventDay ? Number(eventDay) : undefined,
        eventMonth: eventMonth ? Number(eventMonth) : undefined,
      });
    },
    onSuccess: () => {
      toast.success(
        editingItem
          ? 'Đã cập nhật lịch Giỗ / Sự kiện dòng họ'
          : 'Đã ghi lịch Giỗ / Sự kiện dòng họ',
      );
      setOpenSheet(false);
      resetForm();
      void queryClient.invalidateQueries({ queryKey: ['events', activeId] });
    },
  });

  const deleteMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể xóa sự kiện.')),
    mutationFn: (id: string) => deleteEvent(id),
    onSuccess: () => {
      toast.success('Đã xóa sự kiện dòng họ');
      void queryClient.invalidateQueries({ queryKey: ['events', activeId] });
    },
  });

  const rsvpMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể gửi báo danh tham dự.')),
    mutationFn: ({ id, status }: { id: string; status: 'GOING' | 'MAYBE' | 'DECLINED' }) =>
      rsvpEvent(id, status),
    onSuccess: () => {
      toast.success('Đã ghi nhận phản hồi tham dự của bạn');
      void queryClient.invalidateQueries({ queryKey: ['events', activeId] });
    },
  });

  const selectableEventTypes = Object.entries(EVENT_TYPE_LABELS);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Lịch Giỗ Tổ & Sự kiện dòng họ"
        icon={<Calendar className="size-5" />}
        description="Tra cứu các ngày Giỗ Tổ, ngày kỵ (ngày giỗ cá nhân), lễ tảo mộ Thanh minh, mừng thọ và họp họ hằng năm theo Âm lịch hoặc Dương lịch."
        actions={
          canEdit ? (
            <Button onClick={openCreateSheet}>
              <Plus className="size-4" />
              Lập lịch Giỗ / Việc họ
            </Button>
          ) : undefined
        }
      />

      {clanList.length > 0 && (
        <Card className="py-4">
          <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
              <Label htmlFor="events-genealogy" className="shrink-0 text-sm font-medium">
                Sổ gia phả đang xem:
              </Label>
              <select
                value={activeId}
                id="events-genealogy"
                onChange={(e) => setGenealogyId(e.target.value)}
                className={`${SELECT_CLASS_NAME} sm:w-72 md:w-80`}
              >
                {clanList.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>
            <p className="text-muted-foreground text-xs sm:text-sm">
              Tổng cộng <strong className="text-foreground">{items.length}</strong> sự kiện & ngày
              giỗ
            </p>
          </CardContent>
        </Card>
      )}

      {clanList.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Calendar className="size-5" />}
            title="Chưa có sổ gia phả nào được hiển thị"
            description="Hãy lập sổ gia phả hoặc liên hệ Ban quản trị dòng họ để xem lịch giỗ chạp."
          />
        </Card>
      ) : isLoading ? (
        <Card>
          <CardContent className="text-muted-foreground py-10 text-center text-sm">
            Đang mở lịch Giỗ Tổ & Sự kiện dòng họ...
          </CardContent>
        </Card>
      ) : isError ? (
        <ErrorState
          retryLabel="Thử tải lại"
          onRetry={() => void refetch()}
          title="Không thể tải lịch sự kiện dòng họ"
          description={toFriendlyVietnameseError(error, 'Vui lòng kiểm tra kết nối và thử lại.')}
        />
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Calendar className="size-5" />}
            title="Chưa ghi nhận lịch Giỗ Tổ hoặc sự kiện nào"
            description={
              canEdit
                ? 'Nhấn nút “Lập lịch Giỗ / Việc họ” để lưu lại các ngày giỗ Âm lịch hằng năm của dòng tộc.'
                : 'Ban quản trị dòng họ hiện chưa đăng lịch sự kiện mới.'
            }
          />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((ev) => (
            <Card
              key={ev.id}
              className="border-t-primary flex flex-col justify-between border-t-4 transition-shadow hover:shadow-xs"
            >
              <CardHeader className="space-y-1.5 pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge className="px-2 py-0.5 text-xs">
                    {formatTraditionalDate({
                      day: ev.eventDay,
                      year: ev.eventYear,
                      month: ev.eventMonth,
                      calendar: ev.calendar,
                    })}
                  </Badge>
                  <div className="flex flex-wrap items-center gap-1">
                    <Badge className="text-xs" variant="secondary">
                      {getEventTypeLabel(ev.type)}
                    </Badge>
                    {ev.isRecurring && (
                      <Badge variant="outline" className="text-xs">
                        Hằng năm
                      </Badge>
                    )}
                    {canEdit && (
                      <>
                        <Button
                          size="icon"
                          type="button"
                          variant="ghost"
                          className="size-7"
                          aria-label="Sửa sự kiện"
                          onClick={() => openEditSheet(ev)}
                        >
                          <Pencil className="size-3.5" />
                        </Button>
                        <ConfirmActionButton
                          label=""
                          variant="ghost"
                          className="size-7 px-0"
                          confirmLabel="Xóa sự kiện"
                          title="Xác nhận xóa sự kiện?"
                          disabled={deleteMutation.isPending}
                          icon={<Trash2 className="size-3.5" />}
                          onConfirm={() => deleteMutation.mutate(ev.id)}
                          description={`Sự kiện "${ev.title}" sẽ bị xóa khỏi lịch dòng họ.`}
                        />
                      </>
                    )}
                  </div>
                </div>

                <CardTitle className="text-base leading-snug font-semibold">{ev.title}</CardTitle>

                <CardDescription className="flex items-center gap-1.5 text-xs">
                  <MapPin className="text-primary size-3.5 shrink-0" />
                  <span>{ev.location || 'Tổ chức tại Từ đường / Nhà thờ họ'}</span>
                </CardDescription>

                {ev.description && (
                  <p className="text-foreground/85 pt-0.5 text-sm leading-relaxed whitespace-pre-line">
                    {ev.description}
                  </p>
                )}
              </CardHeader>

              <CardContent className="flex flex-col gap-2.5 pt-0">
                <div className="bg-muted/40 flex items-center justify-between rounded-lg border px-3 py-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <Users className="text-primary size-3.5" />
                    Con cháu đã báo danh tham dự:
                  </span>
                  <strong>{ev._count?.participants ?? 0} người</strong>
                </div>

                {canRsvp && (
                  <div className="flex flex-wrap gap-1.5">
                    <Button
                      size="sm"
                      className="flex-1"
                      disabled={rsvpMutation.isPending}
                      onClick={() => rsvpMutation.mutate({ id: ev.id, status: 'GOING' })}
                    >
                      <Check className="size-3.5" />
                      Báo tham dự
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-1"
                      disabled={rsvpMutation.isPending}
                      onClick={() => rsvpMutation.mutate({ id: ev.id, status: 'MAYBE' })}
                    >
                      <HelpCircle className="size-3.5" />
                      Chưa chắc chắn
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={rsvpMutation.isPending}
                      onClick={() => rsvpMutation.mutate({ id: ev.id, status: 'DECLINED' })}
                    >
                      <XCircle className="size-3.5" />
                      Báo vắng
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Ngăn kéo Thêm / Sửa lịch Giỗ / Sự kiện */}
      <Sheet
        open={openSheet}
        onOpenChange={(open) => {
          setOpenSheet(open);
          if (!open) resetForm();
        }}
      >
        <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-lg">
          <SheetHeader className="border-b px-5 py-4 pr-10">
            <SheetTitle className="text-base font-semibold">
              {editingItem ? 'Chỉnh sửa lịch Giỗ / Sự kiện' : 'Lập lịch Giỗ Tổ / Sự kiện dòng họ'}
            </SheetTitle>
            <SheetDescription className="text-xs sm:text-sm">
              Hỗ trợ ghi lịch theo ngày Âm lịch truyền thống để nhắc nhở con cháu sum họp đúng ngày.
            </SheetDescription>
          </SheetHeader>

          <form
            className="flex min-h-0 flex-1 flex-col"
            onSubmit={(e) => {
              e.preventDefault();
              if (!activeId || !title.trim()) return;
              saveMutation.mutate();
            }}
          >
            <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto px-5 py-4">
              <FormField required htmlFor="ev-title" label="Tên lễ giỗ / sự kiện">
                <Input
                  required
                  id="ev-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ví dụ: Đại lễ Giỗ Tổ Họ Nguyễn hằng năm"
                />
              </FormField>

              <div className="grid gap-3.5 sm:grid-cols-2">
                <FormField htmlFor="ev-type" label="Loại việc họ">
                  <select
                    id="ev-type"
                    value={eventType}
                    className={SELECT_CLASS_NAME}
                    onChange={(e) => setEventType(e.target.value)}
                  >
                    {selectableEventTypes.map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </FormField>

                <FormField htmlFor="ev-cal" label="Tính theo lịch">
                  <select
                    id="ev-cal"
                    value={calendar}
                    className={SELECT_CLASS_NAME}
                    onChange={(e) => setCalendar(e.target.value as CalendarType)}
                  >
                    <option value="LUNAR">Âm lịch</option>
                    <option value="SOLAR">Dương lịch</option>
                  </select>
                </FormField>
              </div>

              <div className="grid gap-3.5 sm:grid-cols-2">
                <FormField htmlFor="ev-day" label="Ngày (1 – 30)">
                  <Input
                    min={1}
                    max={31}
                    id="ev-day"
                    type="number"
                    value={eventDay}
                    placeholder="Ví dụ: 15"
                    onChange={(e) => setEventDay(e.target.value)}
                  />
                </FormField>

                <FormField htmlFor="ev-month" label="Tháng (1 – 12)">
                  <Input
                    min={1}
                    max={12}
                    id="ev-month"
                    type="number"
                    value={eventMonth}
                    placeholder="Ví dụ: 3"
                    onChange={(e) => setEventMonth(e.target.value)}
                  />
                </FormField>
              </div>

              <FormField htmlFor="ev-loc" label="Địa điểm tổ chức">
                <Input
                  id="ev-loc"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Ví dụ: Từ đường Đại tôn tại Làng Đông Ngạc"
                />
              </FormField>

              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={isRecurring}
                  className="accent-primary size-4 rounded"
                  onChange={(e) => setIsRecurring(e.target.checked)}
                />
                Sự kiện / Ngày giỗ lặp lại định kỳ hằng năm
              </label>

              <FormField htmlFor="ev-desc" label="Thông báo / Dặn dò con cháu (tùy chọn)">
                <Textarea
                  rows={2}
                  id="ev-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Ghi giờ tập trung dâng hương, phân công lễ vật..."
                />
              </FormField>
            </div>

            <SheetFooter className="flex-row justify-end gap-2 border-t px-5 py-3.5">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setOpenSheet(false);
                  resetForm();
                }}
              >
                Hủy bỏ
              </Button>
              <Button type="submit" disabled={!activeId || !title.trim() || saveMutation.isPending}>
                {saveMutation.isPending
                  ? 'Đang lưu...'
                  : editingItem
                    ? 'Lưu thay đổi'
                    : 'Lưu lịch việc họ'}
              </Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  );
}
