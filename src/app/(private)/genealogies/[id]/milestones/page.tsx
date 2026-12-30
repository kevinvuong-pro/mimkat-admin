'use client';

import { z } from 'zod';
import { toast } from 'sonner';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useParams } from 'next/navigation';
import { zodResolver } from '@hookform/resolvers/zod';
import { Sun, Moon, Plus, User, Users, Pencil, Repeat, Trash2, Calendar } from 'lucide-react';
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query';

import {
  Form,
  FormItem,
  FormField,
  FormLabel,
  FormControl,
  FormMessage,
} from '@/components/ui/form';
import {
  listPersons,
  listMilestones,
  createMilestone,
  deleteMilestone,
  updateMilestone,
  getGenealogyById,
} from '@/services/genealogy';
import {
  Sheet,
  SheetTitle,
  SheetFooter,
  SheetHeader,
  SheetContent,
  SheetDescription,
} from '@/components/ui/sheet';
import {
  Select,
  SelectItem,
  SelectValue,
  SelectContent,
  SelectTrigger,
} from '@/components/ui/select';
import {
  AlertDialog,
  AlertDialogTitle,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogContent,
  AlertDialogDescription,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { getErrorMessage } from '@/lib/api/error-handler';
import { SearchInput } from '@/components/ui/search-input';
import { PaginationBar } from '@/components/ui/pagination-bar';
import type { MilestoneItem, MilestoneType } from '@/types/genealogy';
import { EmptyState, ErrorState } from '@/components/ui/state-display';
import { validatePartialDateFields } from '@/lib/validation/genealogy';
import { PersonMultiSelect } from '@/components/genealogy/person-multi-select';
import { useKeyboardScrollPadding } from '@/hooks/use-keyboard-scroll-padding';
import { genealogyKeys, invalidateGenealogyScope } from '@/lib/genealogy/query-keys';
import { formatPartialDate, MILESTONE_TYPE_LABELS } from '@/components/genealogy/genealogy-labels';
import { GenealogyNavTabs, GenealogyAccessDenied } from '@/components/genealogy/genealogy-nav-tabs';

const ALL_MILESTONE_TYPES: MilestoneType[] = [
  'DEATH_ANNIVERSARY',
  'BIRTHDAY',
  'WEDDING',
  'REUNION',
  'HISTORICAL_EVENT',
  'ACHIEVEMENT',
  'DEATH',
  'OTHER',
];

const MILESTONE_TYPE_STYLES: Record<MilestoneType, { badge: string; header: string }> = {
  OTHER: {
    header: 'bg-primary/12 text-primary',
    badge: 'border-primary/25 bg-primary/10 text-primary',
  },
  BIRTHDAY: {
    header: 'bg-sky-500/12 text-sky-700 dark:text-sky-300',
    badge: 'border-sky-500/25 bg-sky-500/10 text-sky-700 dark:text-sky-300',
  },
  WEDDING: {
    header: 'bg-pink-500/12 text-pink-700 dark:text-pink-300',
    badge: 'border-pink-500/25 bg-pink-500/10 text-pink-700 dark:text-pink-300',
  },
  DEATH: {
    header: 'bg-slate-500/12 text-slate-700 dark:text-slate-300',
    badge: 'border-slate-500/25 bg-slate-500/10 text-slate-700 dark:text-slate-300',
  },
  REUNION: {
    header: 'bg-amber-500/12 text-amber-700 dark:text-amber-300',
    badge: 'border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-300',
  },
  DEATH_ANNIVERSARY: {
    header: 'bg-rose-500/12 text-rose-700 dark:text-rose-300',
    badge: 'border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-300',
  },
  HISTORICAL_EVENT: {
    header: 'bg-violet-500/12 text-violet-700 dark:text-violet-300',
    badge: 'border-violet-500/25 bg-violet-500/10 text-violet-700 dark:text-violet-300',
  },
  ACHIEVEMENT: {
    header: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300',
    badge: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  },
};

const RECURRING_YEAR_VALUE = 'RECURRING';
const MAX_YEAR_OPTION = new Date().getFullYear() + 5;
const MIN_YEAR_OPTION = 1900;
const BASE_YEAR_OPTIONS: number[] = Array.from(
  { length: MAX_YEAR_OPTION - MIN_YEAR_OPTION + 1 },
  (_, index) => MAX_YEAR_OPTION - index,
);

const milestoneFormSchema = z
  .object({
    eventDay: z.string(),
    lunarDay: z.string(),
    eventYear: z.string(),
    lunarYear: z.string(),
    eventMonth: z.string(),
    lunarMonth: z.string(),
    description: z.string().trim().max(2000, 'Mô tả tối đa 2000 ký tự'),
    relatedPersons: z.object({
      allPersons: z.boolean(),
      personIds: z.array(z.string()),
    }),
    title: z
      .string()
      .trim()
      .min(2, 'Tiêu đề phải có ít nhất 2 ký tự')
      .max(200, 'Tiêu đề tối đa 200 ký tự'),
    type: z.enum([
      'BIRTHDAY',
      'DEATH',
      'DEATH_ANNIVERSARY',
      'WEDDING',
      'REUNION',
      'HISTORICAL_EVENT',
      'ACHIEVEMENT',
      'OTHER',
    ]),
  })
  .superRefine((values, ctx) => {
    const solarYear = values.eventYear === RECURRING_YEAR_VALUE ? '' : values.eventYear;
    if (values.eventDay.trim() || values.eventMonth.trim() || solarYear) {
      const solarCheck = validatePartialDateFields(
        {
          isLunar: false,
          year: solarYear,
          day: values.eventDay,
          month: values.eventMonth,
        },
        'Dương lịch',
      );
      if (solarCheck.error) {
        ctx.addIssue({
          path: ['eventYear'],
          message: solarCheck.error,
          code: z.ZodIssueCode.custom,
        });
      }
    }
    const lunarYear = values.lunarYear === RECURRING_YEAR_VALUE ? '' : values.lunarYear;
    if (values.lunarDay.trim() || values.lunarMonth.trim() || lunarYear) {
      const lunarCheck = validatePartialDateFields(
        {
          isLunar: true,
          year: lunarYear,
          day: values.lunarDay,
          month: values.lunarMonth,
        },
        'Âm lịch',
      );
      if (lunarCheck.error) {
        ctx.addIssue({
          path: ['lunarYear'],
          message: lunarCheck.error,
          code: z.ZodIssueCode.custom,
        });
      }
    }
  });

type MilestoneFormValues = z.infer<typeof milestoneFormSchema>;

function MilestoneFormBody({
  initial,
  onSaved,
  genealogyId,
  onOpenChange,
  spacerHeight,
  spacerClassName,
  scrollContainerRef,
}: {
  genealogyId: string;
  onSaved: () => void;
  spacerHeight: number;
  spacerClassName: string;
  initial?: null | MilestoneItem;
  onOpenChange: (open: boolean) => void;
  scrollContainerRef: (node: null | HTMLDivElement) => void;
}) {
  const personsQuery = useQuery({
    queryKey: genealogyKeys.persons(genealogyId, { limit: 100 }),
    queryFn: () => listPersons(genealogyId, { page: 1, limit: 100 }),
  });

  const initialPersonIds =
    initial?.persons && initial.persons.length > 0
      ? initial.persons.map((p) => p.id)
      : initial?.personId
        ? [initial.personId]
        : [];

  const form = useForm<MilestoneFormValues>({
    resolver: zodResolver(milestoneFormSchema),
    defaultValues: {
      title: initial?.title ?? '',
      description: initial?.description ?? '',
      type: (initial?.type ?? 'DEATH_ANNIVERSARY') as MilestoneType,
      eventDay: !initial?.isLunar && initial?.eventDay ? String(initial.eventDay) : '',
      eventMonth: !initial?.isLunar && initial?.eventMonth ? String(initial.eventMonth) : '',
      eventYear:
        !initial?.isLunar && initial?.eventYear ? String(initial.eventYear) : RECURRING_YEAR_VALUE,
      relatedPersons: {
        allPersons: Boolean(initial?.allPersons),
        personIds: initial?.allPersons ? [] : initialPersonIds,
      },
      lunarDay: initial?.lunarDay
        ? String(initial.lunarDay)
        : initial?.isLunar && initial.eventDay
          ? String(initial.eventDay)
          : '',
      lunarMonth: initial?.lunarMonth
        ? String(initial.lunarMonth)
        : initial?.isLunar && initial.eventMonth
          ? String(initial.eventMonth)
          : '',
      lunarYear: initial?.lunarYear
        ? String(initial.lunarYear)
        : initial?.isLunar && initial.eventYear
          ? String(initial.eventYear)
          : RECURRING_YEAR_VALUE,
    },
  });

  const extraYears = [initial?.eventYear, initial?.lunarYear].filter(
    (year): year is number => typeof year === 'number' && year < MIN_YEAR_OPTION,
  );
  const yearOptions =
    extraYears.length > 0
      ? Array.from(new Set([...BASE_YEAR_OPTIONS, ...extraYears])).sort((a, b) => b - a)
      : BASE_YEAR_OPTIONS;

  const isEditing = Boolean(initial);
  const mutation = useMutation({
    onError: (err) => toast.error(getErrorMessage(err, 'Không thể lưu dấu mốc')),
    mutationFn: (values: MilestoneFormValues) => {
      const solarRecurring = values.eventYear === RECURRING_YEAR_VALUE;
      const lunarRecurring = values.lunarYear === RECURRING_YEAR_VALUE;
      const solarYearRaw = solarRecurring ? '' : values.eventYear;
      const lunarYearRaw = lunarRecurring ? '' : values.lunarYear;
      const solarCheck = validatePartialDateFields(
        {
          isLunar: false,
          year: solarYearRaw,
          day: values.eventDay,
          month: values.eventMonth,
        },
        'Dương lịch',
      );
      const lunarCheck = validatePartialDateFields(
        {
          isLunar: true,
          year: lunarYearRaw,
          day: values.lunarDay,
          month: values.lunarMonth,
        },
        'Âm lịch',
      );
      const hasSolar = Boolean(
        solarCheck.date?.year || solarCheck.date?.month || solarCheck.date?.day,
      );
      const hasLunar = Boolean(
        lunarCheck.date?.year || lunarCheck.date?.month || lunarCheck.date?.day,
      );
      const payload = {
        type: values.type,
        title: values.title,
        isLunar: hasLunar && !hasSolar,
        eventDay: solarCheck.date?.day ?? null,
        lunarDay: lunarCheck.date?.day ?? null,
        description: values.description || null,
        eventMonth: solarCheck.date?.month ?? null,
        lunarMonth: lunarCheck.date?.month ?? null,
        allPersons: values.relatedPersons.allPersons,
        isRecurring: solarRecurring && lunarRecurring,
        eventYear: solarRecurring ? null : (solarCheck.date?.year ?? null),
        lunarYear: lunarRecurring ? null : (lunarCheck.date?.year ?? null),
        personIds: values.relatedPersons.allPersons ? [] : values.relatedPersons.personIds,
      };
      return isEditing && initial
        ? updateMilestone(genealogyId, initial.id, payload)
        : createMilestone(genealogyId, payload);
    },
    onSuccess: () => {
      toast.success(isEditing ? 'Đã cập nhật dấu mốc' : 'Đã tạo dấu mốc mới');
      onOpenChange(false);
      onSaved();
    },
  });

  const dateError =
    form.formState.errors.eventYear?.message ?? form.formState.errors.lunarYear?.message;

  return (
    <Form {...form}>
      <form
        noValidate
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
      >
        <div ref={scrollContainerRef} className="min-h-0 flex-1 overflow-y-auto p-5">
          <div className="space-y-4">
            <FormField
              name="title"
              control={form.control}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Tiêu đề *</FormLabel>
                  <FormControl>
                    <Input {...field} maxLength={200} placeholder="VD: Ngày giỗ cụ tổ" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              name="type"
              control={form.control}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Loại sự kiện</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {Object.entries(MILESTONE_TYPE_LABELS).map(([val, label]) => (
                        <SelectItem key={val} value={val}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <fieldset className="space-y-2.5 rounded-lg border px-3 pt-1.5 pb-3">
              <legend className="px-1 text-xs font-medium">Thời gian diễn ra</legend>

              <div className="space-y-1">
                <span className="text-muted-foreground block text-xs font-medium">Dương lịch</span>
                <div className="grid grid-cols-3 gap-2">
                  <FormField
                    name="eventDay"
                    control={form.control}
                    render={({ field }) => (
                      <Input
                        {...field}
                        placeholder="Ngày"
                        inputMode="numeric"
                        aria-label="Ngày dương lịch"
                      />
                    )}
                  />
                  <FormField
                    name="eventMonth"
                    control={form.control}
                    render={({ field }) => (
                      <Input
                        {...field}
                        inputMode="numeric"
                        placeholder="Tháng"
                        aria-label="Tháng dương lịch"
                      />
                    )}
                  />
                  <FormField
                    name="eventYear"
                    control={form.control}
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger className="w-full" aria-label="Năm dương lịch">
                            <SelectValue placeholder="Hàng năm" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent className="max-h-64">
                          <SelectItem value={RECURRING_YEAR_VALUE}>Hàng năm</SelectItem>
                          {yearOptions.map((year) => (
                            <SelectItem key={year} value={String(year)}>
                              {year}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <span className="text-muted-foreground block text-xs font-medium">Âm lịch</span>
                <div className="grid grid-cols-3 gap-2">
                  <FormField
                    name="lunarDay"
                    control={form.control}
                    render={({ field }) => (
                      <Input
                        {...field}
                        placeholder="Ngày"
                        inputMode="numeric"
                        aria-label="Ngày âm lịch"
                      />
                    )}
                  />
                  <FormField
                    name="lunarMonth"
                    control={form.control}
                    render={({ field }) => (
                      <Input
                        {...field}
                        inputMode="numeric"
                        placeholder="Tháng"
                        aria-label="Tháng âm lịch"
                      />
                    )}
                  />
                  <FormField
                    name="lunarYear"
                    control={form.control}
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger className="w-full" aria-label="Năm âm lịch">
                            <SelectValue placeholder="Hàng năm" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent className="max-h-64">
                          <SelectItem value={RECURRING_YEAR_VALUE}>Hàng năm</SelectItem>
                          {yearOptions.map((year) => (
                            <SelectItem key={year} value={String(year)}>
                              {year}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </div>
              </div>

              {dateError ? (
                <p role="alert" className="text-destructive text-xs">
                  {dateError}
                </p>
              ) : null}
            </fieldset>

            <FormField
              name="relatedPersons"
              control={form.control}
              render={({ field }) => (
                <FormItem>
                  <FormLabel htmlFor="milestone-related-persons">Thành viên liên quan</FormLabel>
                  <FormControl>
                    <PersonMultiSelect
                      value={field.value}
                      onChange={field.onChange}
                      id="milestone-related-persons"
                      persons={personsQuery.data?.items ?? []}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              name="description"
              control={form.control}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Mô tả</FormLabel>
                  <FormControl>
                    <Textarea {...field} rows={3} maxLength={2000} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
          <div aria-hidden="true" className={spacerClassName} style={{ height: spacerHeight }} />
        </div>

        <SheetFooter className="flex-row items-center justify-end gap-2 border-t px-5 py-3.5">
          <Button
            size="sm"
            type="button"
            variant="outline"
            disabled={mutation.isPending}
            onClick={() => onOpenChange(false)}
          >
            Hủy
          </Button>
          <Button size="sm" type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? 'Đang lưu...' : isEditing ? 'Lưu cập nhật' : 'Lưu dấu mốc'}
          </Button>
        </SheetFooter>
      </form>
    </Form>
  );
}

export default function GenealogyMilestonesPage() {
  const { id: genealogyId } = useParams<{ id: string }>();

  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [editing, setEditing] = useState<null | MilestoneItem>(null);
  const [deleting, setDeleting] = useState<null | MilestoneItem>(null);
  const [typeFilter, setTypeFilter] = useState<'ALL' | MilestoneType>('ALL');

  const { spacerHeight, spacerClassName, scrollContainerRef } = useKeyboardScrollPadding(sheetOpen);

  const infoQuery = useQuery({
    queryKey: genealogyKeys.info(genealogyId),
    queryFn: () => getGenealogyById(genealogyId),
  });
  const milestonesQuery = useQuery({
    placeholderData: keepPreviousData,
    queryKey: genealogyKeys.milestones(genealogyId, {
      page,
      type: typeFilter,
      search: appliedSearch,
    }),
    queryFn: () =>
      listMilestones(genealogyId, {
        page,
        limit: 20,
        search: appliedSearch || undefined,
        type: typeFilter === 'ALL' ? undefined : typeFilter,
      }),
  });

  const isAdmin = infoQuery.data?.myRole === 'OWNER' || infoQuery.data?.myRole === 'ADMIN';

  const refresh = () => {
    void invalidateGenealogyScope(queryClient, genealogyId);
  };

  const deleteMutation = useMutation({
    onError: (err) => toast.error(getErrorMessage(err, 'Không thể xóa dấu mốc')),
    mutationFn: (milestoneId: string) => deleteMilestone(genealogyId, milestoneId),
    onSuccess: () => {
      toast.success('Đã xóa dấu mốc');
      setDeleting(null);
      refresh();
    },
  });

  const items = milestonesQuery.data?.items ?? [];
  const meta = milestonesQuery.data?.meta;
  const formKey = `${sheetOpen ? 'open' : 'closed'}-${editing?.id ?? 'new'}-${editing?.updatedAt ?? ''}`;

  if (infoQuery.isError) {
    return <GenealogyAccessDenied error={infoQuery.error} />;
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        icon={<Calendar className="size-5" />}
        title={infoQuery.data?.name || 'Dấu mốc gia phả'}
        description="Lưu giữ sinh nhật, ngày giỗ (hỗ trợ lặp lại hàng năm), ngày cưới và sự kiện dòng họ."
        actions={
          isAdmin ? (
            <Button
              size="sm"
              onClick={() => {
                setEditing(null);
                setSheetOpen(true);
              }}
            >
              <Plus className="mr-1.5 size-4" />
              Tạo dấu mốc
            </Button>
          ) : null
        }
      />

      <GenealogyNavTabs active="milestones" info={infoQuery.data} genealogyId={genealogyId} />

      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <SearchInput
          value={searchInput}
          clearLabel="Xóa tìm kiếm"
          onChange={setSearchInput}
          placeholder="Tìm dấu mốc..."
          containerClassName="min-w-0 flex-1 sm:max-w-sm"
          onClear={() => {
            setSearchInput('');
            setAppliedSearch('');
            setPage(1);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
              setAppliedSearch(searchInput.trim());
              setPage(1);
            }
          }}
        />

        <Select
          value={typeFilter}
          onValueChange={(value) => {
            setTypeFilter(value as 'ALL' | MilestoneType);
            setPage(1);
          }}
        >
          <SelectTrigger
            aria-label="Lọc loại dấu mốc"
            className="bg-surface-elevated w-[156px] shrink-0 sm:w-[200px]"
          >
            <SelectValue placeholder="Loại dấu mốc" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Tất cả loại</SelectItem>
            {ALL_MILESTONE_TYPES.map((key) => (
              <SelectItem key={key} value={key}>
                {MILESTONE_TYPE_LABELS[key]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {milestonesQuery.isLoading ? (
        <div className="grid gap-3 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-2xl" />
          ))}
        </div>
      ) : milestonesQuery.isError ? (
        <ErrorState
          retryLabel="Thử lại"
          title="Không thể tải danh sách dấu mốc"
          onRetry={() => void milestonesQuery.refetch()}
          description={getErrorMessage(milestonesQuery.error)}
        />
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Calendar className="size-5" />}
            title={
              appliedSearch || typeFilter !== 'ALL'
                ? 'Không tìm thấy dấu mốc phù hợp'
                : 'Chưa có dấu mốc nào'
            }
            description={
              appliedSearch || typeFilter !== 'ALL'
                ? 'Thử thay đổi từ khóa tìm kiếm hoặc chọn loại dấu mốc khác.'
                : 'Ghi lại ngày giỗ, sinh nhật và những sự kiện quan trọng để con cháu cùng ghi nhớ.'
            }
            action={
              appliedSearch || typeFilter !== 'ALL' ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setSearchInput('');
                    setAppliedSearch('');
                    setTypeFilter('ALL');
                    setPage(1);
                  }}
                >
                  Xóa bộ lọc
                </Button>
              ) : isAdmin ? (
                <Button
                  size="sm"
                  onClick={() => {
                    setEditing(null);
                    setSheetOpen(true);
                  }}
                >
                  <Plus className="mr-1.5 size-4" />
                  Tạo dấu mốc đầu tiên
                </Button>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <>
          <div className="grid min-w-0 gap-3 md:grid-cols-2">
            {items.map((ms) => {
              const typeStyle = MILESTONE_TYPE_STYLES[ms.type];
              const hasSolar = Boolean(ms.eventYear || ms.eventMonth || ms.eventDay);
              const lunarDay = ms.lunarDay ?? (ms.isLunar && !hasSolar ? ms.eventDay : null);
              const lunarMonth = ms.lunarMonth ?? (ms.isLunar && !hasSolar ? ms.eventMonth : null);
              const lunarYear = ms.lunarYear ?? (ms.isLunar && !hasSolar ? ms.eventYear : null);
              const hasLunar = Boolean(lunarYear || lunarMonth || lunarDay);
              const tileIsLunar = !ms.eventMonth && !ms.eventDay && hasLunar;
              const tileMonth = ms.eventMonth ?? lunarMonth;
              const tileDay = ms.eventDay ?? lunarDay;
              const tileYear = ms.eventYear ?? lunarYear;
              const dateHeader = tileMonth ? `Tháng ${tileMonth}` : tileYear ? 'Năm' : 'Ngày';
              const datePrimary = tileDay ?? (tileMonth ? '—' : (tileYear ?? '—'));

              return (
                <Card
                  key={ms.id}
                  className="hover:border-primary/35 flex min-w-0 flex-col gap-0 overflow-hidden rounded-2xl py-0 transition-all hover:shadow-xs"
                >
                  <CardContent className="flex min-w-0 flex-1 items-start gap-3.5 p-4">
                    <div className="bg-background border-border/80 flex w-14 shrink-0 flex-col overflow-hidden rounded-xl border text-center shadow-2xs">
                      <div
                        className={`px-1 py-1 text-[10px] leading-none font-semibold ${typeStyle.header}`}
                      >
                        {dateHeader}
                      </div>
                      <div className="flex h-10 flex-col items-center justify-center px-1">
                        <span
                          className={`leading-none font-bold tabular-nums ${
                            tileDay || !tileYear ? 'text-lg' : 'text-sm'
                          }`}
                        >
                          {datePrimary}
                        </span>
                        {tileIsLunar ? (
                          <span className="text-muted-foreground mt-0.5 text-[9px] leading-none font-medium">
                            ÂL
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <p className="line-clamp-2 text-sm leading-snug font-semibold">{ms.title}</p>
                      <div className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                        {hasSolar && !ms.isLunar ? (
                          <span
                            title="Dương lịch"
                            className="inline-flex min-w-0 items-center gap-1 tabular-nums"
                          >
                            <Sun className="size-3.5 shrink-0 text-amber-500" />
                            <span className="truncate">
                              {formatPartialDate(ms.eventYear, ms.eventMonth, ms.eventDay)}
                            </span>
                          </span>
                        ) : null}
                        {hasLunar ? (
                          <span
                            title="Âm lịch"
                            className="inline-flex min-w-0 items-center gap-1 tabular-nums"
                          >
                            <Moon className="size-3.5 shrink-0 text-indigo-400" />
                            <span className="truncate">
                              {formatPartialDate(lunarYear, lunarMonth, lunarDay, true)}
                            </span>
                          </span>
                        ) : null}
                        {!hasSolar && !hasLunar ? (
                          <span className="inline-flex min-w-0 items-center gap-1 tabular-nums">
                            <Calendar className="size-3.5 shrink-0" />
                            <span className="truncate">{formatPartialDate(ms.eventYear)}</span>
                          </span>
                        ) : null}
                      </div>
                      {ms.description ? (
                        <p className="text-muted-foreground line-clamp-2 text-xs leading-relaxed">
                          {ms.description}
                        </p>
                      ) : null}
                      {ms.allPersons || (ms.persons && ms.persons.length > 0) || ms.person ? (
                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                          {ms.allPersons ? (
                            <Badge
                              variant="outline"
                              title="Thành viên liên quan"
                              className="gap-1 border-violet-500/30 bg-violet-500/10 text-[10px] text-violet-700 dark:text-violet-300"
                            >
                              <Users className="size-3 shrink-0" />
                              Tất cả thành viên
                            </Badge>
                          ) : ms.persons && ms.persons.length > 0 ? (
                            <>
                              {ms.persons.slice(0, 2).map((p) => (
                                <Badge
                                  key={p.id}
                                  variant="outline"
                                  title="Thành viên liên quan"
                                  className="gap-1 border-violet-500/30 bg-violet-500/10 text-[10px] text-violet-700 dark:text-violet-300"
                                >
                                  <User className="size-3 shrink-0" />
                                  {p.fullName}
                                </Badge>
                              ))}
                              {ms.persons.length > 2 ? (
                                <Badge
                                  variant="outline"
                                  title="Thành viên liên quan khác"
                                  className="border-violet-500/30 bg-violet-500/10 text-[10px] text-violet-700 dark:text-violet-300"
                                >
                                  +{ms.persons.length - 2}
                                </Badge>
                              ) : null}
                            </>
                          ) : ms.person ? (
                            <Badge
                              variant="outline"
                              title="Thành viên liên quan"
                              className="gap-1 border-violet-500/30 bg-violet-500/10 text-[10px] text-violet-700 dark:text-violet-300"
                            >
                              <User className="size-3 shrink-0" />
                              {ms.person.fullName}
                            </Badge>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  </CardContent>

                  <div className="bg-muted/20 flex items-center justify-between gap-2 border-t px-3.5 py-2">
                    <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                      <Badge variant="outline" className={`text-[10px] ${typeStyle.badge}`}>
                        {MILESTONE_TYPE_LABELS[ms.type]}
                      </Badge>
                      {ms.isRecurring ? (
                        <Badge variant="secondary" className="gap-1 text-[10px]">
                          <Repeat className="size-3" /> Hàng năm
                        </Badge>
                      ) : null}
                    </div>

                    {isAdmin ? (
                      <div className="flex shrink-0 items-center gap-0.5">
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label={`Chỉnh sửa ${ms.title}`}
                          className="text-muted-foreground hover:text-foreground size-7"
                          onClick={() => {
                            setEditing(ms);
                            setSheetOpen(true);
                          }}
                        >
                          <Pencil className="size-3.5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label={`Xóa ${ms.title}`}
                          onClick={() => setDeleting(ms)}
                          className="text-muted-foreground hover:text-destructive size-7"
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    ) : null}
                  </div>
                </Card>
              );
            })}
          </div>

          {meta && meta.totalPages > 1 ? (
            <Card className="py-0">
              <PaginationBar
                pageSize={20}
                page={meta.page}
                total={meta.total}
                onPageChange={setPage}
                totalPages={meta.totalPages}
                isFetching={milestonesQuery.isFetching}
              />
            </Card>
          ) : null}
        </>
      )}

      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
          <SheetHeader className="border-b px-5 py-4 pr-10">
            <SheetTitle className="text-base">
              {editing ? 'Chỉnh sửa dấu mốc' : 'Tạo dấu mốc mới'}
            </SheetTitle>
            <SheetDescription className="text-xs">
              Điền riêng ngày/tháng/năm Dương lịch hoặc Âm lịch (có thể để trống).
            </SheetDescription>
          </SheetHeader>
          {sheetOpen ? (
            <MilestoneFormBody
              key={formKey}
              initial={editing}
              onSaved={refresh}
              genealogyId={genealogyId}
              onOpenChange={setSheetOpen}
              spacerHeight={spacerHeight}
              spacerClassName={spacerClassName}
              scrollContainerRef={scrollContainerRef}
            />
          ) : null}
        </SheetContent>
      </Sheet>

      <AlertDialog
        open={Boolean(deleting)}
        onOpenChange={(v) => !v && !deleteMutation.isPending && setDeleting(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xác nhận xóa dấu mốc?</AlertDialogTitle>
            <AlertDialogDescription>
              Bạn sắp xóa dấu mốc <strong>{deleting?.title}</strong> khỏi gia phả.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMutation.isPending}>Hủy</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleteMutation.isPending}
              onClick={(e) => {
                e.preventDefault();
                if (deleting) deleteMutation.mutate(deleting.id);
              }}
            >
              {deleteMutation.isPending ? 'Đang xóa...' : 'Xác nhận xóa'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
