'use client';

import { z } from 'zod';
import { toast } from 'sonner';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useParams } from 'next/navigation';
import { zodResolver } from '@hookform/resolvers/zod';
import { X, Check, Clock, XCircle, ArrowRight, FileCheck2 } from 'lucide-react';
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query';

import type {
  Gender,
  ProposalItem,
  DatePrecision,
  MarriageStatus,
  ProposalStatus,
  ParentChildType,
} from '@/types/genealogy';
import {
  Form,
  FormItem,
  FormField,
  FormLabel,
  FormControl,
  FormMessage,
} from '@/components/ui/form';
import {
  listProposals,
  cancelProposal,
  reviewProposal,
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
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  GENDER_LABELS,
  PROPOSAL_TYPE_LABELS,
  MARRIAGE_STATUS_LABELS,
  PROPOSAL_STATUS_LABELS,
  PARENT_CHILD_TYPE_LABELS,
} from '@/components/genealogy/genealogy-labels';
import { cn, getUserInitials } from '@/lib/utils';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { getErrorMessage } from '@/lib/api/error-handler';
import { PaginationBar } from '@/components/ui/pagination-bar';
import { EmptyState, ErrorState } from '@/components/ui/state-display';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { useKeyboardScrollPadding } from '@/hooks/use-keyboard-scroll-padding';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';
import { genealogyKeys, invalidateGenealogyScope } from '@/lib/genealogy/query-keys';
import { GenealogyNavTabs, GenealogyAccessDenied } from '@/components/genealogy/genealogy-nav-tabs';

const DATE_PRECISION_LABELS: Record<DatePrecision, string> = {
  YEAR: 'Năm',
  MONTH: 'Tháng/Năm',
  UNKNOWN: 'Chưa rõ',
  DAY: 'Ngày/Tháng/Năm',
};

const PROPOSAL_STATUS_STYLES: Record<ProposalStatus, string> = {
  REJECTED: 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300',
  PENDING: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
  CANCELLED: 'border-slate-500/30 bg-slate-500/10 text-slate-700 dark:text-slate-300',
  APPROVED: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
};

const FIELD_LABELS: Record<string, string> = {
  reason: 'Lý do',
  notes: 'Ghi chú',
  title: 'Tiêu đề',
  gender: 'Giới tính',
  biography: 'Tiểu sử',
  deathDay: 'Ngày mất',
  deathYear: 'Năm mất',
  description: 'Mô tả',
  type: 'Loại quan hệ',
  birthDay: 'Ngày sinh',
  birthYear: 'Năm sinh',
  deathPlace: 'Nơi mất',
  fullName: 'Họ và tên',
  avatar: 'Ảnh đại diện',
  birthPlace: 'Nơi sinh',
  deathMonth: 'Tháng mất',
  endDay: 'Ngày kết thúc',
  endYear: 'Năm kết thúc',
  birthMonth: 'Tháng sinh',
  isDeceased: 'Tình trạng',
  startDay: 'Ngày kết hôn',
  startYear: 'Năm kết hôn',
  endMonth: 'Tháng kết thúc',
  spouseName: 'Tên vợ/chồng',
  startMonth: 'Tháng kết hôn',
  status: 'Tình trạng hôn nhân',
  deathIsLunar: 'Ngày mất âm lịch',
  birthIsLunar: 'Ngày sinh âm lịch',
  deathLunarDay: 'Ngày mất âm lịch',
  deathLunarYear: 'Năm mất âm lịch',
  birthLunarDay: 'Ngày sinh âm lịch',
  birthLunarYear: 'Năm sinh âm lịch',
  spouseGender: 'Giới tính vợ/chồng',
  endIsLunar: 'Ngày kết thúc âm lịch',
  deathLunarMonth: 'Tháng mất âm lịch',
  startIsLunar: 'Ngày kết hôn âm lịch',
  birthLunarMonth: 'Tháng sinh âm lịch',
  deathDatePrecision: 'Độ chính xác ngày mất',
  birthDatePrecision: 'Độ chính xác ngày sinh',
  endDatePrecision: 'Độ chính xác ngày kết thúc',
  startDatePrecision: 'Độ chính xác ngày kết hôn',
};

const STRUCTURAL_KEYS = new Set([
  'childId',
  'parentId',
  'personId',
  'childName',
  'parentIds',
  'marriageId',
  'parentName',
  'personName',
  'parentNames',
  'birthIsLunar',
  'deathIsLunar',
  'startIsLunar',
  'endIsLunar',
  'spousePersonId',
  'relationshipId',
  'expectedVersion',
  'endDatePrecision',
  'birthDatePrecision',
  'deathDatePrecision',
  'startDatePrecision',
]);

function formatFieldValue(key: string, value: unknown): string {
  if (value === null || value === undefined || value === '') return 'Chưa có';
  if (key === 'avatar') return typeof value === 'string' && value ? 'Đã cập nhật ảnh' : 'Chưa có';
  if (key === 'gender' || key === 'spouseGender') {
    return GENDER_LABELS[value as Gender] ?? 'Chưa rõ';
  }
  if (key === 'status') {
    return MARRIAGE_STATUS_LABELS[value as MarriageStatus] ?? 'Không xác định';
  }
  if (key === 'type') {
    return PARENT_CHILD_TYPE_LABELS[value as ParentChildType] ?? 'Khác';
  }
  if (
    key === 'birthDatePrecision' ||
    key === 'deathDatePrecision' ||
    key === 'startDatePrecision' ||
    key === 'endDatePrecision'
  ) {
    return DATE_PRECISION_LABELS[value as DatePrecision] ?? 'Chưa rõ';
  }
  if (key === 'isDeceased') return value ? 'Đã mất' : 'Còn sống';
  if (typeof value === 'boolean') return value ? 'Có' : 'Không';
  if (Array.isArray(value)) return `${value.length} mục liên kết`;
  return String(value);
}

function RelationshipContextSummary({ proposal }: { proposal: ProposalItem }) {
  const snap = proposal.beforeSnapshot ?? {};
  const pay = proposal.payload ?? {};

  const parentName = typeof snap.parentName === 'string' ? snap.parentName : null;
  const childName = typeof snap.childName === 'string' ? snap.childName : null;
  const personName = typeof snap.personName === 'string' ? snap.personName : null;
  const spouseName =
    typeof pay.spouseName === 'string' && pay.spouseName
      ? pay.spouseName
      : typeof snap.spouseName === 'string'
        ? snap.spouseName
        : null;
  const relType = (
    typeof pay.type === 'string' ? pay.type : typeof snap.type === 'string' ? snap.type : null
  ) as null | ParentChildType;
  const parentNames = Array.isArray(snap.parentNames)
    ? snap.parentNames.filter((x): x is string => typeof x === 'string')
    : [];

  if (parentName && childName) {
    const isRemoval =
      proposal.type === 'REMOVE_PARENT_RELATIONSHIP' ||
      proposal.type === 'REMOVE_CHILD_RELATIONSHIP';
    return (
      <div className="bg-muted/50 flex flex-wrap items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs">
        <span className="text-muted-foreground font-medium">
          {isRemoval ? 'Gỡ quan hệ cha mẹ – con:' : 'Thiết lập cha mẹ – con:'}
        </span>
        <span className="font-semibold">{parentName}</span>
        <ArrowRight className="text-muted-foreground size-3.5" />
        <span className="font-semibold">{childName}</span>
        {relType ? (
          <Badge variant="secondary" className="text-[10px]">
            {PARENT_CHILD_TYPE_LABELS[relType] ?? relType}
          </Badge>
        ) : null}
      </div>
    );
  }

  if (personName && spouseName) {
    const isRemoval = proposal.type === 'REMOVE_SPOUSE';
    return (
      <div className="bg-muted/50 flex flex-wrap items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs">
        <span className="text-muted-foreground font-medium">
          {isRemoval ? 'Gỡ quan hệ hôn nhân:' : 'Quan hệ hôn nhân:'}
        </span>
        <span className="font-semibold">{personName}</span>
        <span className="text-rose-500">♥</span>
        <span className="font-semibold">{spouseName}</span>
      </div>
    );
  }

  if (parentNames.length > 0) {
    return (
      <div className="bg-muted/50 rounded-xl border px-3.5 py-2 text-xs">
        <span className="text-muted-foreground font-medium">Cha/mẹ liên kết khi tạo: </span>
        <span className="font-semibold">{parentNames.join(', ')}</span>
      </div>
    );
  }

  return null;
}

function ProposalDiffTable({
  payload,
  proposalType,
  beforeSnapshot,
}: {
  proposalType: string;
  payload: Record<string, unknown>;
  beforeSnapshot: null | Record<string, unknown>;
}) {
  const isUpdate = proposalType === 'UPDATE_PERSON' || proposalType === 'UPDATE_SPOUSE';
  const candidateKeys = Object.keys(payload).filter((k) => !STRUCTURAL_KEYS.has(k));

  const keys =
    isUpdate && beforeSnapshot
      ? candidateKeys.filter(
          (k) => JSON.stringify(beforeSnapshot[k] ?? null) !== JSON.stringify(payload[k] ?? null),
        )
      : candidateKeys;

  if (keys.length === 0) {
    return null;
  }

  const hasPrevious = Boolean(beforeSnapshot) && isUpdate;

  return (
    <div className="overflow-hidden rounded-xl border text-xs">
      <div className="bg-muted/60 text-muted-foreground grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.2fr)] gap-2 border-b px-3 py-2 font-medium">
        <span>Trường thông tin</span>
        <span>{hasPrevious ? 'Giá trị hiện tại' : 'Phân loại'}</span>
        <span>Giá trị đề xuất</span>
      </div>
      <div className="divide-y">
        {keys.map((key) => {
          const oldVal = hasPrevious && beforeSnapshot ? beforeSnapshot[key] : undefined;
          const newVal = payload[key];
          const changed = hasPrevious
            ? JSON.stringify(oldVal ?? null) !== JSON.stringify(newVal ?? null)
            : true;
          return (
            <div
              key={key}
              className={cn(
                'grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.2fr)] items-start gap-2 px-3 py-2',
                changed && 'bg-emerald-500/[0.04]',
              )}
            >
              <span className="text-foreground/90 font-medium break-words">
                {FIELD_LABELS[key] ?? 'Thông tin khác'}
              </span>
              <span className="text-muted-foreground break-words">
                {hasPrevious ? formatFieldValue(key, oldVal) : 'Thông tin mới'}
              </span>
              <span
                className={cn(
                  'font-medium break-words',
                  changed ? 'text-emerald-700 dark:text-emerald-300' : 'text-foreground',
                )}
              >
                {formatFieldValue(key, newVal)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const rejectProposalSchema = z.object({
  rejectionReason: z
    .string()
    .trim()
    .min(1, 'Vui lòng nhập lý do từ chối')
    .max(1000, 'Lý do từ chối tối đa 1000 ký tự'),
});

type RejectProposalFormValues = z.infer<typeof rejectProposalSchema>;

export default function GenealogyProposalsPage() {
  const { id: genealogyId } = useParams<{ id: string }>();

  const queryClient = useQueryClient();

  const rejectForm = useForm<RejectProposalFormValues>({
    defaultValues: { rejectionReason: '' },
    resolver: zodResolver(rejectProposalSchema),
  });

  const currentUserId = useCurrentUserStore((state) => state.currentUser?.id);

  const [page, setPage] = useState(1);
  const [rejectTarget, setRejectTarget] = useState<null | ProposalItem>(null);
  const [statusFilter, setStatusFilter] = useState<'ALL' | ProposalStatus>('ALL');

  const { spacerHeight, spacerClassName, scrollContainerRef } = useKeyboardScrollPadding(
    Boolean(rejectTarget),
  );

  const infoQuery = useQuery({
    queryKey: genealogyKeys.info(genealogyId),
    queryFn: () => getGenealogyById(genealogyId),
  });
  const proposalsQuery = useQuery({
    placeholderData: keepPreviousData,
    queryKey: genealogyKeys.proposals(genealogyId, { page, status: statusFilter }),
    queryFn: () =>
      listProposals(genealogyId, {
        page,
        limit: 20,
        status: statusFilter === 'ALL' ? undefined : statusFilter,
      }),
  });

  const isAdmin = infoQuery.data?.myRole === 'OWNER' || infoQuery.data?.myRole === 'ADMIN';

  const refresh = () => {
    void invalidateGenealogyScope(queryClient, genealogyId);
  };

  const reviewMutation = useMutation({
    onError: (err) => toast.error(getErrorMessage(err, 'Không thể xử lý đề xuất')),
    mutationFn: ({
      reason,
      version,
      decision,
      proposalId,
    }: {
      reason?: string;
      version: number;
      proposalId: string;
      decision: 'APPROVED' | 'REJECTED';
    }) =>
      reviewProposal(genealogyId, proposalId, {
        decision,
        rejectionReason: reason,
        expectedVersion: version,
      }),
    onSuccess: (_, vars) => {
      toast.success(
        vars.decision === 'APPROVED'
          ? 'Đã phê duyệt đề xuất và cập nhật cây gia phả'
          : 'Đã từ chối đề xuất',
      );
      setRejectTarget(null);
      rejectForm.reset({ rejectionReason: '' });
      refresh();
    },
  });

  const cancelMutation = useMutation({
    onError: (err) => toast.error(getErrorMessage(err, 'Không thể hủy đề xuất')),
    mutationFn: (proposalId: string) => cancelProposal(genealogyId, proposalId),
    onSuccess: () => {
      toast.success('Đã hủy đề xuất');
      refresh();
    },
  });

  const items = proposalsQuery.data?.items ?? [];
  const meta = proposalsQuery.data?.meta;

  if (infoQuery.isError) {
    return <GenealogyAccessDenied error={infoQuery.error} />;
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        icon={<FileCheck2 className="size-5" />}
        title={infoQuery.data?.name || 'Phê duyệt đề xuất'}
        description={
          isAdmin
            ? 'Xem xét trực quan thay đổi trước/sau và phê duyệt hoặc từ chối đề xuất từ thành viên.'
            : 'Theo dõi trạng thái các đề xuất bạn đã gửi và hủy đề xuất đang chờ nếu cần.'
        }
      />

      <GenealogyNavTabs active="proposals" info={infoQuery.data} genealogyId={genealogyId} />

      <div
        role="group"
        aria-label="Lọc trạng thái đề xuất"
        className="-mx-1 flex items-center gap-1.5 overflow-x-auto px-1 pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {(
          [
            ['ALL', 'Tất cả'],
            ['PENDING', 'Chờ duyệt'],
            ['APPROVED', 'Đã duyệt'],
            ['REJECTED', 'Từ chối'],
            ['CANCELLED', 'Đã hủy'],
          ] as const
        ).map(([key, label]) => (
          <Button
            key={key}
            size="sm"
            aria-pressed={statusFilter === key}
            className="h-8 shrink-0 text-xs whitespace-nowrap"
            variant={statusFilter === key ? 'default' : 'outline'}
            onClick={() => {
              setStatusFilter(key);
              setPage(1);
            }}
          >
            {label}
          </Button>
        ))}
      </div>

      {proposalsQuery.isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-44 w-full rounded-2xl" />
          ))}
        </div>
      ) : proposalsQuery.isError ? (
        <ErrorState
          retryLabel="Thử lại"
          title="Không thể tải danh sách đề xuất"
          onRetry={() => void proposalsQuery.refetch()}
          description={getErrorMessage(proposalsQuery.error)}
        />
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            title="Chưa có đề xuất nào"
            icon={<FileCheck2 className="size-5" />}
            description="Khi thành viên gửi đề xuất thêm hoặc sửa thông tin, đề xuất sẽ hiển thị tại đây."
          />
        </Card>
      ) : (
        <>
          <div className="space-y-3">
            {items.map((p) => {
              const isMine = p.submittedById === currentUserId;
              const submitterName = p.submittedBy?.fullName || p.submittedBy?.username || 'Ẩn danh';
              const reviewerName = p.reviewer?.fullName || p.reviewer?.username;
              const showFooterActions = p.status === 'PENDING' && ((isAdmin && !isMine) || isMine);

              return (
                <Card
                  key={p.id}
                  className="hover:border-primary/35 flex flex-col gap-0 overflow-hidden rounded-2xl py-0 transition-all hover:shadow-xs"
                >
                  <div className="flex flex-col gap-2.5 border-b px-4 py-3.5 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <Avatar className="size-9 shrink-0 border">
                        {p.submittedBy?.avatar ? (
                          <AvatarImage alt={submitterName} src={p.submittedBy.avatar} />
                        ) : null}
                        <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
                          {getUserInitials(submitterName)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="text-sm leading-snug font-semibold break-words">
                          {p.title || PROPOSAL_TYPE_LABELS[p.type]}
                        </p>
                        <div className="text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                          <span>{submitterName}</span>
                          <span aria-hidden="true">•</span>
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Clock className="size-3 shrink-0" />
                            {new Date(p.createdAt).toLocaleString('vi-VN')}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 pl-12 sm:shrink-0 sm:justify-end sm:pl-0">
                      <Badge
                        variant="outline"
                        className="border-sky-500/30 bg-sky-500/10 text-[10px] text-sky-700 dark:text-sky-300"
                      >
                        {PROPOSAL_TYPE_LABELS[p.type]}
                      </Badge>
                      <Badge
                        variant="outline"
                        className={cn('text-[10px]', PROPOSAL_STATUS_STYLES[p.status])}
                      >
                        {PROPOSAL_STATUS_LABELS[p.status]}
                      </Badge>
                    </div>
                  </div>

                  <CardContent className="space-y-3 p-4">
                    {p.reason ? (
                      <div className="bg-muted/35 rounded-lg px-3 py-2 text-xs leading-relaxed">
                        <span className="text-muted-foreground font-medium">Lý do đề xuất: </span>
                        <span>{p.reason}</span>
                      </div>
                    ) : null}

                    {p.rejectionReason ? (
                      <div className="text-destructive bg-destructive/5 border-destructive/20 rounded-lg border px-3 py-2 text-xs leading-relaxed">
                        <span className="font-semibold">Lý do từ chối: </span>
                        <span>{p.rejectionReason}</span>
                      </div>
                    ) : null}

                    <RelationshipContextSummary proposal={p} />

                    <ProposalDiffTable
                      payload={p.payload}
                      proposalType={p.type}
                      beforeSnapshot={p.beforeSnapshot}
                    />
                  </CardContent>

                  {showFooterActions || reviewerName ? (
                    <div className="bg-muted/20 flex flex-wrap items-center justify-between gap-2 border-t px-4 py-2.5">
                      <div className="text-muted-foreground text-xs">
                        {reviewerName
                          ? `Xử lý bởi: ${reviewerName}${
                              p.reviewedAt
                                ? ` • ${new Date(p.reviewedAt).toLocaleString('vi-VN')}`
                                : ''
                            }`
                          : isMine
                            ? 'Bạn là người gửi đề xuất này'
                            : 'Đang chờ quản trị viên phê duyệt'}
                      </div>

                      {showFooterActions ? (
                        <div className="flex flex-wrap items-center gap-2">
                          {isAdmin && !isMine ? (
                            <>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-8 text-xs"
                                disabled={reviewMutation.isPending}
                                onClick={() => {
                                  setRejectTarget(p);
                                  rejectForm.reset({ rejectionReason: '' });
                                }}
                              >
                                <X className="mr-1 size-3.5" />
                                Từ chối
                              </Button>
                              <Button
                                size="sm"
                                className="h-8 text-xs"
                                disabled={reviewMutation.isPending}
                                onClick={() =>
                                  reviewMutation.mutate({
                                    proposalId: p.id,
                                    version: p.version,
                                    decision: 'APPROVED',
                                  })
                                }
                              >
                                <Check className="mr-1 size-3.5" />
                                Phê duyệt
                              </Button>
                            </>
                          ) : null}
                          {isMine ? (
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={cancelMutation.isPending}
                              onClick={() => cancelMutation.mutate(p.id)}
                              className="text-muted-foreground hover:text-destructive h-8 text-xs"
                            >
                              <XCircle className="mr-1 size-3.5" />
                              Hủy đề xuất
                            </Button>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  ) : null}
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
                isFetching={proposalsQuery.isFetching}
              />
            </Card>
          ) : null}
        </>
      )}

      {/* Reject Proposal Sheet */}
      <Sheet open={Boolean(rejectTarget)} onOpenChange={(v) => !v && setRejectTarget(null)}>
        <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
          <SheetHeader className="border-b px-5 py-4 pr-10">
            <SheetTitle className="text-base">Từ chối đề xuất</SheetTitle>
            <SheetDescription className="text-xs">
              {rejectTarget?.title || (rejectTarget ? PROPOSAL_TYPE_LABELS[rejectTarget.type] : '')}
            </SheetDescription>
          </SheetHeader>
          <Form {...rejectForm}>
            <form
              noValidate
              className="flex min-h-0 flex-1 flex-col"
              onSubmit={rejectForm.handleSubmit((values) => {
                if (!rejectTarget) return;
                reviewMutation.mutate({
                  decision: 'REJECTED',
                  proposalId: rejectTarget.id,
                  version: rejectTarget.version,
                  reason: values.rejectionReason || undefined,
                });
              })}
            >
              <div ref={scrollContainerRef} className="min-h-0 flex-1 overflow-y-auto p-5">
                <div className="space-y-4">
                  <FormField
                    name="rejectionReason"
                    control={rejectForm.control}
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Lý do từ chối *</FormLabel>
                        <FormControl>
                          <Textarea
                            {...field}
                            rows={4}
                            maxLength={1000}
                            placeholder="Ghi rõ lý do để thành viên có thể chỉnh sửa và gửi lại..."
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <div
                  aria-hidden="true"
                  className={spacerClassName}
                  style={{ height: spacerHeight }}
                />
              </div>
              <SheetFooter className="flex-row items-center justify-end gap-2 border-t px-5 py-3.5">
                <Button
                  size="sm"
                  type="button"
                  variant="outline"
                  disabled={reviewMutation.isPending}
                  onClick={() => setRejectTarget(null)}
                >
                  Hủy
                </Button>
                <Button
                  size="sm"
                  type="submit"
                  variant="destructive"
                  disabled={reviewMutation.isPending}
                >
                  {reviewMutation.isPending ? 'Đang xử lý...' : 'Xác nhận từ chối'}
                </Button>
              </SheetFooter>
            </form>
          </Form>
        </SheetContent>
      </Sheet>
    </div>
  );
}
