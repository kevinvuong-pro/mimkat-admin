'use client';

import { toast } from 'sonner';
import { useState } from 'react';
import { Plus, Clock, Pencil, Trash2 } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import {
  listTimeline,
  listGenealogies,
  createTimelineEvent,
  deleteTimelineEvent,
  updateTimelineEvent,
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
  formatTraditionalDate,
  getTimelineCategoryLabel,
  TIMELINE_CATEGORY_LABELS,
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
import type { CalendarType, TimelineEventItem } from '@/types/giapha';
import { EmptyState, ErrorState } from '@/components/ui/state-display';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';
import { Card, CardTitle, CardHeader, CardContent, CardDescription } from '@/components/ui/card';

export default function TimelinePage() {
  const queryClient = useQueryClient();

  const [title, setTitle] = useState('');
  const [dateText, setDateText] = useState('');
  const [eventYear, setEventYear] = useState('');
  const [openSheet, setOpenSheet] = useState(false);
  const [description, setDescription] = useState('');
  const [genealogyId, setGenealogyId] = useState('');
  const [category, setCategory] = useState('CLAN_EVENT');
  const [calendar, setCalendar] = useState<CalendarType>('LUNAR');
  const [editingItem, setEditingItem] = useState<null | TimelineEventItem>(null);

  const { data: genealogies } = useQuery({
    queryKey: ['genealogies', 'content'],
    queryFn: () => listGenealogies({ limit: 50 }),
  });

  const permissions = useCurrentUserStore((s) => s.currentUser?.permissions) ?? [];
  const clanList = genealogies?.items ?? [];
  const activeId = genealogyId || clanList[0]?.id || '';
  const activeGenealogy = clanList.find((g) => g.id === activeId);
  const canEdit =
    activeGenealogy?.myMembership?.role === 'ADMIN' &&
    hasPermission(permissions, 'content', 'manage');

  const {
    error,
    isError,
    refetch,
    isLoading,
    data: items = [],
  } = useQuery({
    enabled: Boolean(activeId),
    queryKey: ['timeline', activeId],
    queryFn: () => listTimeline(activeId),
  });

  const resetForm = () => {
    setTitle('');
    setEventYear('');
    setDateText('');
    setDescription('');
    setCategory('CLAN_EVENT');
    setCalendar('LUNAR');
    setEditingItem(null);
  };

  const openCreateSheet = () => {
    resetForm();
    setOpenSheet(true);
  };

  const openEditSheet = (item: TimelineEventItem) => {
    setEditingItem(item);
    setTitle(item.title);
    setCategory(item.category || 'CLAN_EVENT');
    setCalendar(item.calendar);
    setEventYear(item.eventYear != null ? String(item.eventYear) : '');
    setDateText(item.dateText ?? '');
    setDescription(item.description ?? '');
    setOpenSheet(true);
  };

  const saveMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể lưu mốc lịch sử.')),
    mutationFn: () => {
      if (editingItem) {
        return updateTimelineEvent(editingItem.id, {
          calendar,
          category,
          title: title.trim(),
          dateText: dateText.trim() || null,
          description: description.trim() || null,
          eventYear: eventYear ? Number(eventYear) : null,
        });
      }
      return createTimelineEvent({
        calendar,
        category,
        title: title.trim(),
        genealogyId: activeId,
        dateText: dateText.trim() || undefined,
        description: description.trim() || undefined,
        eventYear: eventYear ? Number(eventYear) : undefined,
      });
    },
    onSuccess: () => {
      toast.success(
        editingItem
          ? 'Đã cập nhật mốc lịch sử dòng họ'
          : 'Đã ghi thêm mốc lịch sử vào biên niên sử dòng họ',
      );
      setOpenSheet(false);
      resetForm();
      void queryClient.invalidateQueries({ queryKey: ['timeline', activeId] });
    },
  });

  const deleteMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể xóa mốc lịch sử.')),
    mutationFn: (id: string) => deleteTimelineEvent(id),
    onSuccess: () => {
      toast.success('Đã xóa mốc lịch sử');
      void queryClient.invalidateQueries({ queryKey: ['timeline', activeId] });
    },
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        icon={<Clock className="size-5" />}
        title="Biên niên sử & Mốc lịch sử dòng họ"
        description="Ghi chép theo trình tự thời gian những dấu mốc đáng nhớ: Thủy Tổ khai cơ lập nghiệp, xây dựng và trùng tu từ đường, khoa bảng vinh danh và các sự kiện trọng đại qua các đời."
        actions={
          canEdit ? (
            <Button onClick={openCreateSheet}>
              <Plus className="size-4" />
              Ghi thêm mốc lịch sử
            </Button>
          ) : undefined
        }
      />

      {clanList.length > 0 && (
        <Card className="py-4">
          <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
              <Label htmlFor="timeline-genealogy" className="shrink-0 text-sm font-medium">
                Sổ gia phả đang xem:
              </Label>
              <select
                value={activeId}
                id="timeline-genealogy"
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
              Tổng cộng <strong className="text-foreground">{items.length}</strong> mốc lịch sử
            </p>
          </CardContent>
        </Card>
      )}

      {clanList.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Clock className="size-5" />}
            title="Chưa có sổ gia phả nào được hiển thị"
            description="Hãy lập sổ gia phả hoặc liên hệ Ban quản trị dòng họ để được cấp quyền xem."
          />
        </Card>
      ) : isLoading ? (
        <Card>
          <CardContent className="text-muted-foreground py-10 text-center text-sm">
            Đang mở biên niên sử dòng họ...
          </CardContent>
        </Card>
      ) : isError ? (
        <ErrorState
          retryLabel="Thử tải lại"
          onRetry={() => void refetch()}
          title="Không thể tải mốc lịch sử"
          description={toFriendlyVietnameseError(error, 'Vui lòng kiểm tra kết nối và thử lại.')}
        />
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Clock className="size-5" />}
            title="Chưa có mốc lịch sử nào được ghi chép"
            description={
              canEdit
                ? 'Nhấn nút “Ghi thêm mốc lịch sử” để bắt đầu lưu lại các dấu mốc truyền thống của dòng họ.'
                : 'Ban quản trị dòng họ hiện chưa cập nhật biên niên sử cho sổ phả này.'
            }
          />
        </Card>
      ) : (
        <div className="border-primary/30 relative ml-3 flex flex-col gap-4 border-l-2 pl-5 sm:ml-4 sm:pl-7">
          {items.map((item) => (
            <div key={item.id} className="relative">
              <span
                aria-hidden="true"
                className="bg-primary ring-background absolute top-4 -left-[27px] size-3 rounded-full ring-4 sm:-left-[35px]"
              />
              <Card className="transition-shadow hover:shadow-xs">
                <CardHeader className="space-y-1.5 pb-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge className="px-2 py-0.5 text-xs">
                        {formatTraditionalDate({
                          day: item.eventDay,
                          year: item.eventYear,
                          month: item.eventMonth,
                          calendar: item.calendar,
                          dateText: item.dateText,
                        })}
                      </Badge>
                      {item.category && (
                        <Badge className="text-xs" variant="secondary">
                          {getTimelineCategoryLabel(item.category)}
                        </Badge>
                      )}
                    </div>
                    {canEdit && (
                      <div className="flex items-center gap-1">
                        <Button
                          size="sm"
                          type="button"
                          variant="ghost"
                          onClick={() => openEditSheet(item)}
                        >
                          <Pencil className="size-3.5" />
                          Sửa
                        </Button>
                        <ConfirmActionButton
                          label="Xóa"
                          variant="ghost"
                          confirmLabel="Xóa mốc"
                          title="Xác nhận xóa mốc lịch sử?"
                          disabled={deleteMutation.isPending}
                          icon={<Trash2 className="size-3.5" />}
                          onConfirm={() => deleteMutation.mutate(item.id)}
                          description={`Mốc "${item.title}" sẽ bị gỡ khỏi biên niên sử dòng họ.`}
                        />
                      </div>
                    )}
                  </div>
                  <CardTitle className="text-base leading-snug font-semibold">
                    {item.title}
                  </CardTitle>
                  {item.description && (
                    <CardDescription className="text-foreground/85 text-sm leading-relaxed whitespace-pre-line">
                      {item.description}
                    </CardDescription>
                  )}
                </CardHeader>
              </Card>
            </div>
          ))}
        </div>
      )}

      {/* Ngăn kéo Thêm / Sửa mốc lịch sử */}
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
              {editingItem ? 'Chỉnh sửa mốc lịch sử dòng họ' : 'Ghi thêm mốc lịch sử dòng họ'}
            </SheetTitle>
            <SheetDescription className="text-xs sm:text-sm">
              Lưu lại năm diễn ra và câu chuyện lịch sử để thế hệ con cháu mai sau tra cứu.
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
              <FormField required htmlFor="tl-title" label="Tiêu đề mốc sự kiện">
                <Input
                  required
                  id="tl-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ví dụ: Khởi dựng Từ đường Họ Nguyễn"
                />
              </FormField>

              <div className="grid gap-3.5 sm:grid-cols-2">
                <FormField htmlFor="tl-cat" label="Nhóm sự kiện">
                  <select
                    id="tl-cat"
                    value={category}
                    className={SELECT_CLASS_NAME}
                    onChange={(e) => setCategory(e.target.value)}
                  >
                    {Object.entries(TIMELINE_CATEGORY_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </FormField>

                <FormField htmlFor="tl-cal" label="Loại lịch">
                  <select
                    id="tl-cal"
                    value={calendar}
                    className={SELECT_CLASS_NAME}
                    onChange={(e) => setCalendar(e.target.value as CalendarType)}
                  >
                    <option value="LUNAR">Âm lịch</option>
                    <option value="SOLAR">Dương lịch</option>
                  </select>
                </FormField>
              </div>

              <FormField htmlFor="tl-year" label="Năm diễn ra (nếu biết số năm)">
                <Input
                  id="tl-year"
                  type="number"
                  value={eventYear}
                  placeholder="Ví dụ: 1890"
                  onChange={(e) => setEventYear(e.target.value)}
                />
              </FormField>

              <FormField htmlFor="tl-datetext" label="Ghi chú niên đại chữ (nếu ước lượng)">
                <Input
                  id="tl-datetext"
                  value={dateText}
                  placeholder="Ví dụ: Mùa xuân năm Canh Dần"
                  onChange={(e) => setDateText(e.target.value)}
                />
              </FormField>

              <FormField htmlFor="tl-desc" label="Nội dung ghi chép chi tiết">
                <Textarea
                  rows={3}
                  id="tl-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Ghi rõ bối cảnh, người chủ trì, ý nghĩa đối với dòng họ..."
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
                    : 'Lưu mốc lịch sử'}
              </Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  );
}
