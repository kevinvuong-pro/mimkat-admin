'use client';

import { toast } from 'sonner';
import { Suspense, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { X, Check, Pencil, Trash2, ShieldAlert, ClipboardCheck } from 'lucide-react';

import {
  listApprovals,
  rejectRequest,
  approveRequest,
  listGenealogies,
  cancelApprovalRequest,
  deleteApprovalRequest,
  updateApprovalRequest,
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
  getEntityTypeLabel,
  getApprovalActionLabel,
  getApprovalStatusLabel,
  toFriendlyVietnameseError,
  formatDataEntriesForDisplay,
} from '@/lib/giapha/vn-labels';
import {
  FormField,
  PaginationBar,
  SELECT_CLASS_NAME,
  ConfirmActionButton,
} from '@/components/giapha/giapha-shared';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { hasPermission } from '@/lib/auth/permissions';
import { PageHeader } from '@/components/ui/page-header';
import type { ApprovalRequestItem } from '@/types/giapha';
import { EmptyState, ErrorState } from '@/components/ui/state-display';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';
import { Card, CardTitle, CardHeader, CardContent, CardDescription } from '@/components/ui/card';

const PAGE_SIZE = 15;

function ApprovalsPageContent() {
  const queryClient = useQueryClient();

  const currentUser = useCurrentUserStore((s) => s.currentUser);

  const [page, setPage] = useState(1);
  const [editReason, setEditReason] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [filterGenealogyId, setFilterGenealogyId] = useState('');
  const [editFields, setEditFields] = useState<Record<string, string>>({});
  const [reviewNoteById, setReviewNoteById] = useState<Record<string, string>>({});
  // Edit state for requester's own PENDING proposal
  const [editingRequest, setEditingRequest] = useState<null | ApprovalRequestItem>(null);

  const cancelMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể hủy đề xuất.')),
    mutationFn: (id: string) => cancelApprovalRequest(id),
    onSuccess: () => {
      toast.success('Đã hủy đề xuất');
      void queryClient.invalidateQueries({ queryKey: ['approvals'] });
    },
  });
  const deleteMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể xóa đề xuất.')),
    mutationFn: (id: string) => deleteApprovalRequest(id),
    onSuccess: () => {
      toast.success('Đã xóa đề xuất');
      void queryClient.invalidateQueries({ queryKey: ['approvals'] });
    },
  });
  const approveMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể phê duyệt đề xuất này.')),
    mutationFn: (payload: { id: string; note?: string }) =>
      approveRequest(payload.id, payload.note?.trim() || 'Đã kiểm tra và phê duyệt'),
    onSuccess: () => {
      toast.success('Đã phê duyệt và cập nhật dữ liệu lên cây gia phả');
      void queryClient.invalidateQueries({ queryKey: ['approvals'] });
      void queryClient.invalidateQueries({ queryKey: ['tree'] });
      void queryClient.invalidateQueries({ queryKey: ['genealogy-persons'] });
      void queryClient.invalidateQueries({ queryKey: ['genealogy-person'] });
    },
  });
  const rejectMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể từ chối đề xuất này.')),
    mutationFn: (payload: { id: string; note?: string }) =>
      rejectRequest(payload.id, payload.note?.trim() || 'Ban quản trị từ chối đề xuất'),
    onSuccess: () => {
      toast.success('Đã từ chối đề xuất');
      void queryClient.invalidateQueries({ queryKey: ['approvals'] });
    },
  });
  const updateMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể cập nhật đề xuất.')),
    mutationFn: () => {
      const nextProposed: Record<string, unknown> = { ...(editingRequest?.proposedData ?? {}) };
      for (const [key, rawVal] of Object.entries(editFields)) {
        const original = editingRequest?.proposedData?.[key];
        if (typeof original === 'number') {
          const parsed = Number(rawVal);
          nextProposed[key] = Number.isFinite(parsed) ? parsed : original;
        } else if (typeof original === 'boolean') {
          nextProposed[key] = rawVal === 'true';
        } else {
          nextProposed[key] = rawVal;
        }
      }
      return updateApprovalRequest(editingRequest!.id, {
        reason: editReason.trim(),
        proposedData: nextProposed,
      });
    },
    onSuccess: () => {
      toast.success('Đã cập nhật đề xuất');
      setEditingRequest(null);
      void queryClient.invalidateQueries({ queryKey: ['approvals'] });
    },
  });

  const permissions = currentUser?.permissions ?? [];

  const canReadApprovals = hasPermission(permissions, 'approvals', 'read');
  const canReviewApprovals = hasPermission(permissions, 'approvals', 'review');

  const openEditRequest = (req: ApprovalRequestItem) => {
    setEditingRequest(req);
    setEditReason(req.reason ?? '');
    const initialFields: Record<string, string> = {};
    for (const [key, val] of Object.entries(req.proposedData ?? {})) {
      if (val === null || val === undefined) continue;
      if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
        initialFields[key] = String(val);
      }
    }
    setEditFields(initialFields);
  };

  const { data: genealogiesData } = useQuery({
    enabled: canReadApprovals,
    queryKey: ['genealogies', 'approvals'],
    queryFn: () => listGenealogies({ limit: 50 }),
  });
  const { data, error, isError, refetch, isLoading } = useQuery({
    enabled: canReadApprovals,
    queryKey: ['approvals', page, statusFilter, filterGenealogyId],
    queryFn: () =>
      listApprovals({
        page,
        limit: PAGE_SIZE,
        status: statusFilter || undefined,
        genealogyId: filterGenealogyId || undefined,
      }),
  });

  if (!canReadApprovals) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Đề xuất & Phê duyệt"
          icon={<ClipboardCheck className="size-5" />}
          description="Khu vực theo dõi và phê duyệt đề xuất thay đổi dữ liệu gia phả."
        />
        <Card>
          <EmptyState
            icon={<ShieldAlert className="size-5" />}
            title="Bạn không có quyền truy cập trang này"
            description="Tài khoản hiện tại không được cấp quyền xem đề xuất gia phả."
          />
        </Card>
      </div>
    );
  }

  const items = data?.items ?? [];
  const meta = data?.meta;
  const genealogies = genealogiesData?.items ?? [];
  const isClanAdminAnywhere =
    canReviewApprovals && genealogies.some((g) => g.myMembership?.role === 'ADMIN');

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        icon={<ClipboardCheck className="size-5" />}
        title={isClanAdminAnywhere ? 'Phê duyệt đề xuất thay đổi' : 'Đề xuất của tôi'}
        description={
          isClanAdminAnywhere
            ? 'Xét duyệt các đề xuất chỉnh sửa thông tin cá nhân, hôn nhân và quan hệ huyết thống từ thành viên trong gia phả bạn quản lý.'
            : 'Theo dõi các đề xuất bạn đã gửi. Với đề xuất đang chờ duyệt, bạn có thể chỉnh sửa hoặc xóa.'
        }
      />

      <Card className="py-4">
        <CardContent className="grid gap-3.5 sm:grid-cols-2">
          <FormField label="Gia phả">
            <select
              value={filterGenealogyId}
              className={SELECT_CLASS_NAME}
              onChange={(e) => {
                setFilterGenealogyId(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Tất cả gia phả</option>
              {genealogies.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </FormField>

          <FormField label="Trạng thái">
            <select
              value={statusFilter}
              className={SELECT_CLASS_NAME}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Tất cả trạng thái</option>
              <option value="PENDING">Đang chờ duyệt</option>
              <option value="APPROVED">Đã phê duyệt</option>
              <option value="REJECTED">Đã từ chối</option>
              <option value="CANCELLED">Đã hủy</option>
            </select>
          </FormField>
        </CardContent>
      </Card>

      {isLoading ? (
        <Card>
          <CardContent className="text-muted-foreground py-10 text-center text-sm">
            Đang tải danh sách đề xuất...
          </CardContent>
        </Card>
      ) : isError ? (
        <ErrorState
          retryLabel="Thử tải lại"
          onRetry={() => void refetch()}
          title="Không thể tải danh sách đề xuất"
          description={toFriendlyVietnameseError(error, 'Vui lòng kiểm tra kết nối và thử lại.')}
        />
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            title="Chưa có đề xuất nào"
            icon={<ClipboardCheck className="size-5" />}
            description={
              canReviewApprovals
                ? 'Hiện không có yêu cầu thay đổi nào khớp với bộ lọc.'
                : 'Bạn chưa gửi đề xuất nào. Hãy mở cây gia phả và nhấn vào một thành viên để gửi đề xuất chỉnh sửa.'
            }
          />
        </Card>
      ) : (
        <div className="space-y-4">
          {items.map((req) => {
            const entries = formatDataEntriesForDisplay(req.proposedData);
            const isOwner = Boolean(currentUser?.id && req.requesterId === currentUser.id);
            const canEditOrDelete = isOwner && req.status === 'PENDING';
            const badgeVariant =
              req.status === 'APPROVED'
                ? 'default'
                : req.status === 'REJECTED'
                  ? 'destructive'
                  : 'secondary';

            return (
              <Card key={req.id}>
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <CardTitle className="text-base">
                        {getApprovalActionLabel(req.actionType)} —{' '}
                        {getEntityTypeLabel(req.entityType)}
                      </CardTitle>
                      <CardDescription className="text-xs">
                        {[
                          req.genealogy?.name,
                          `Người đề xuất: ${req.requester?.fullName || req.requester?.email || req.requesterId}`,
                          new Date(req.createdAt).toLocaleString('vi-VN'),
                        ]
                          .filter(Boolean)
                          .join(' • ')}
                      </CardDescription>
                    </div>
                    <Badge variant={badgeVariant}>{getApprovalStatusLabel(req.status)}</Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  {req.reason && (
                    <p className="text-foreground/90 text-xs">
                      <span className="font-medium">Lý do:</span> {req.reason}
                    </p>
                  )}

                  {entries.length > 0 && (
                    <div className="bg-muted/40 grid gap-1.5 rounded-lg border p-3 text-xs sm:grid-cols-2">
                      {entries.map((entry) => (
                        <div key={entry.key}>
                          <span className="text-muted-foreground">{entry.label}:</span>{' '}
                          <span className="font-medium">{entry.value}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {req.reviewNote && (
                    <p className="text-muted-foreground text-xs">
                      <span className="font-medium">Ghi chú xét duyệt:</span> {req.reviewNote}
                    </p>
                  )}

                  {canEditOrDelete && (
                    <div className="flex flex-wrap justify-end gap-2 border-t pt-3">
                      <Button
                        size="sm"
                        type="button"
                        variant="outline"
                        onClick={() => openEditRequest(req)}
                      >
                        <Pencil className="size-3.5" />
                        Sửa
                      </Button>
                      <Button
                        size="sm"
                        type="button"
                        variant="outline"
                        disabled={cancelMutation.isPending}
                        onClick={() => cancelMutation.mutate(req.id)}
                      >
                        <X className="size-3.5" />
                        Hủy đề xuất
                      </Button>
                      <ConfirmActionButton
                        label="Xóa"
                        variant="destructive"
                        confirmLabel="Xóa đề xuất"
                        title="Xác nhận xóa đề xuất này?"
                        icon={<Trash2 className="size-3.5" />}
                        onConfirm={() => deleteMutation.mutate(req.id)}
                        description="Đề xuất đang chờ duyệt sẽ bị xóa vĩnh viễn."
                      />
                    </div>
                  )}

                  {req.status === 'PENDING' && req.canReview && (
                    <div className="flex flex-col gap-2 border-t pt-3 sm:flex-row sm:items-center sm:justify-between">
                      <Input
                        className="h-8 sm:max-w-sm"
                        value={reviewNoteById[req.id] ?? ''}
                        placeholder="Ghi chú khi duyệt / từ chối (tùy chọn)"
                        onChange={(e) =>
                          setReviewNoteById((prev) => ({ ...prev, [req.id]: e.target.value }))
                        }
                      />
                      <div className="flex gap-2">
                        <ConfirmActionButton
                          label="Phê duyệt"
                          confirmLabel="Phê duyệt"
                          title="Phê duyệt đề xuất này?"
                          icon={<Check className="size-4" />}
                          description="Dữ liệu đề xuất sẽ được cập nhật trực tiếp lên cây gia phả."
                          onConfirm={() =>
                            approveMutation.mutate({ id: req.id, note: reviewNoteById[req.id] })
                          }
                        />
                        <Button
                          size="sm"
                          variant="destructive"
                          disabled={rejectMutation.isPending}
                          onClick={() =>
                            rejectMutation.mutate({ id: req.id, note: reviewNoteById[req.id] })
                          }
                        >
                          <X className="size-4" />
                          Từ chối
                        </Button>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}

          {meta && (
            <PaginationBar
              page={page}
              total={meta.total}
              onPageChange={setPage}
              totalPages={meta.totalPages}
            />
          )}
        </div>
      )}

      {/* Sheet chỉnh sửa đề xuất PENDING của chính user */}
      <Sheet
        open={Boolean(editingRequest)}
        onOpenChange={(open) => !open && setEditingRequest(null)}
      >
        <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-lg">
          <SheetHeader className="border-b px-5 py-4 pr-10">
            <SheetTitle className="text-base font-semibold">Chỉnh sửa đề xuất</SheetTitle>
            <SheetDescription className="text-xs sm:text-sm">
              {editingRequest
                ? `${getApprovalActionLabel(editingRequest.actionType)} — ${getEntityTypeLabel(editingRequest.entityType)}`
                : ''}
            </SheetDescription>
          </SheetHeader>

          <form
            className="flex min-h-0 flex-1 flex-col"
            onSubmit={(e) => {
              e.preventDefault();
              updateMutation.mutate();
            }}
          >
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
              <FormField label="Lý do đề xuất" htmlFor="edit-req-reason">
                <Textarea
                  rows={2}
                  value={editReason}
                  id="edit-req-reason"
                  onChange={(e) => setEditReason(e.target.value)}
                />
              </FormField>

              {Object.entries(editFields).map(([key, val]) => {
                const displayMeta = formatDataEntriesForDisplay({ [key]: val })[0];
                const label = displayMeta?.label ?? key;
                return (
                  <FormField key={key} label={label} htmlFor={`edit-req-${key}`}>
                    <Input
                      value={val}
                      id={`edit-req-${key}`}
                      onChange={(e) =>
                        setEditFields((prev) => ({ ...prev, [key]: e.target.value }))
                      }
                    />
                  </FormField>
                );
              })}
            </div>

            <SheetFooter className="border-t px-5 py-3">
              <Button
                type="button"
                variant="outline"
                disabled={updateMutation.isPending}
                onClick={() => setEditingRequest(null)}
              >
                Hủy
              </Button>
              <Button type="submit" disabled={updateMutation.isPending}>
                {updateMutation.isPending ? 'Đang lưu...' : 'Lưu thay đổi'}
              </Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  );
}

export default function ApprovalsPage() {
  return (
    <Suspense
      fallback={
        <div className="text-muted-foreground p-6 text-center text-sm">
          Đang tải trang đề xuất...
        </div>
      }
    >
      <ApprovalsPageContent />
    </Suspense>
  );
}
