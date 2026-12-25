'use client';

import { toast } from 'sonner';
import { useState } from 'react';
import { X, Plus, Check, ClipboardCheck } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import {
  listApprovals,
  rejectRequest,
  approveRequest,
  listGenealogies,
  cancelApprovalRequest,
  createApprovalRequest,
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
import type { ApprovalActionType } from '@/types/giapha';
import { EmptyState, ErrorState } from '@/components/ui/state-display';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';
import { Card, CardTitle, CardHeader, CardContent, CardDescription } from '@/components/ui/card';

const PAGE_SIZE = 15;

export default function ApprovalsPage() {
  const queryClient = useQueryClient();

  const currentUser = useCurrentUserStore((s) => s.currentUser);

  const [page, setPage] = useState(1);
  const [reason, setReason] = useState('');
  const [mineOnly, setMineOnly] = useState(false);
  const [genealogyId, setGenealogyId] = useState('');
  const [proposedName, setProposedName] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showPropose, setShowPropose] = useState(false);
  const [entityType, setEntityType] = useState('Person');
  const [filterGenealogyId, setFilterGenealogyId] = useState('');
  const [actionType, setActionType] = useState<ApprovalActionType>('CREATE');

  const { data: genealogiesData } = useQuery({
    queryKey: ['genealogies', 'approvals'],
    queryFn: () => listGenealogies({ limit: 50 }),
  });
  const { data, error, isError, refetch, isLoading } = useQuery({
    queryKey: ['approvals', page, mineOnly, statusFilter, filterGenealogyId],
    queryFn: () =>
      listApprovals({
        page,
        limit: PAGE_SIZE,
        mineOnly: mineOnly || undefined,
        status: statusFilter || undefined,
        genealogyId: filterGenealogyId || undefined,
      }),
  });

  const cancelMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể hủy đề xuất.')),
    mutationFn: (id: string) => cancelApprovalRequest(id),
    onSuccess: () => {
      toast.success('Đã hủy đề xuất của bạn');
      void queryClient.invalidateQueries({ queryKey: ['approvals'] });
    },
  });
  const proposeMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể gửi đề xuất mới.')),
    mutationFn: () =>
      createApprovalRequest({
        actionType,
        entityType,
        reason: reason.trim() || undefined,
        genealogyId: genealogyId || undefined,
        proposedData: {
          name: proposedName.trim(),
          fullName: proposedName.trim(),
        },
      }),
    onSuccess: () => {
      toast.success('Đã gửi đề xuất lên Ban quản trị gia phả');
      setShowPropose(false);
      setProposedName('');
      setReason('');
      void queryClient.invalidateQueries({ queryKey: ['approvals'] });
    },
  });
  const rejectMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể từ chối đề xuất này.')),
    mutationFn: (id: string) => rejectRequest(id, 'Ban quản trị từ chối đề xuất'),
    onSuccess: () => {
      toast.success('Đã từ chối đề xuất');
      void queryClient.invalidateQueries({ queryKey: ['approvals'] });
    },
  });
  const approveMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể phê duyệt đề xuất này.')),
    mutationFn: (id: string) => approveRequest(id, 'Đã kiểm tra tư liệu và phê duyệt'),
    onSuccess: () => {
      toast.success('Đã phê duyệt và cập nhật thông tin vào sổ gia phả');
      void queryClient.invalidateQueries({ queryKey: ['approvals'] });
    },
  });

  const permissions = currentUser?.permissions ?? [];
  const canCreateApproval = hasPermission(permissions, 'approvals', 'create');
  const canReviewApprovals = hasPermission(permissions, 'approvals', 'review');

  const items = data?.items ?? [];
  const meta = data?.meta;
  const genealogies = genealogiesData?.items ?? [];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Đề xuất & Phê duyệt thay đổi"
        icon={<ClipboardCheck className="size-5" />}
        description="Nơi con cháu gửi thông tin bổ sung vào sổ gia phả và Ban quản trị kiểm duyệt các thay đổi quan trọng về thế hệ, hôn nhân, cha mẹ – con hoặc đối chiếu hồ sơ."
        actions={
          canCreateApproval ? (
            <Button onClick={() => setShowPropose(true)}>
              <Plus className="size-4" />
              Gửi đề xuất bổ sung
            </Button>
          ) : undefined
        }
      />

      {/* Bộ lọc rõ ràng */}
      <Card className="py-4">
        <CardContent className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          <FormField label="Phạm vi hiển thị">
            <div className="flex gap-2">
              <Button
                type="button"
                className="flex-1"
                variant={!mineOnly ? 'default' : 'outline'}
                onClick={() => {
                  setMineOnly(false);
                  setPage(1);
                }}
              >
                Tất cả trong quyền hạn
              </Button>
              <Button
                type="button"
                className="flex-1"
                variant={mineOnly ? 'default' : 'outline'}
                onClick={() => {
                  setMineOnly(true);
                  setPage(1);
                }}
              >
                Đề xuất của tôi
              </Button>
            </div>
          </FormField>

          <FormField htmlFor="ap-status" label="Trạng thái xét duyệt">
            <select
              id="ap-status"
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
              <option value="CANCELLED">Đã hủy đề xuất</option>
            </select>
          </FormField>

          <FormField htmlFor="ap-gen" label="Sổ gia phả">
            <select
              id="ap-gen"
              value={filterGenealogyId}
              className={SELECT_CLASS_NAME}
              onChange={(e) => {
                setFilterGenealogyId(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Tất cả sổ gia phả</option>
              {genealogies.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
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
            title="Chưa có đề xuất nào trong mục này"
            icon={<ClipboardCheck className="size-5" />}
            description="Con cháu trong họ có thể nhấn “Gửi đề xuất bổ sung” để đề nghị cập nhật thêm thành viên hoặc tư liệu mới."
          />
        </Card>
      ) : (
        <>
          <div className="flex flex-col gap-3.5">
            {items.map((req) => {
              const isRequester = req.requesterId === currentUser?.id;
              const canReview =
                typeof req.canReview === 'boolean' ? req.canReview : canReviewApprovals;
              const formattedEntries = formatDataEntriesForDisplay(req.proposedData);

              return (
                <Card
                  key={req.id}
                  className={req.status === 'PENDING' ? 'border-l-primary border-l-4' : undefined}
                >
                  <CardHeader className="pb-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <CardTitle className="text-base">
                        {getApprovalActionLabel(req.actionType)} —{' '}
                        {getEntityTypeLabel(req.entityType)}
                        {req.genealogy ? ` (${req.genealogy.name})` : ''}
                      </CardTitle>
                      <Badge
                        className="text-xs font-medium"
                        variant={
                          req.status === 'PENDING'
                            ? 'default'
                            : req.status === 'REJECTED'
                              ? 'destructive'
                              : 'secondary'
                        }
                      >
                        {getApprovalStatusLabel(req.status)}
                      </Badge>
                    </div>
                    <CardDescription className="text-xs">
                      Người gửi:{' '}
                      <strong className="text-foreground">
                        {req.requester?.fullName || req.requester?.email || 'Thành viên'}
                      </strong>
                      {' • '}Ngày gửi: {new Date(req.createdAt).toLocaleString('vi-VN')}
                      {req.reviewer
                        ? ` • Người duyệt: ${req.reviewer.fullName || req.reviewer.email}`
                        : ''}
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="flex flex-col gap-3">
                    {req.reason && (
                      <div className="text-sm">
                        <span className="text-muted-foreground">Lý do & Căn cứ tư liệu: </span>
                        <span className="text-foreground font-medium">{req.reason}</span>
                      </div>
                    )}

                    {formattedEntries.length > 0 && (
                      <div className="bg-muted/40 grid gap-1.5 rounded-lg border p-3 text-xs sm:grid-cols-2 sm:text-sm">
                        {formattedEntries.map((entry) => (
                          <div key={entry.key}>
                            <span className="text-muted-foreground">{entry.label}: </span>
                            <strong className="text-foreground break-words">{entry.value}</strong>
                          </div>
                        ))}
                      </div>
                    )}

                    {req.status === 'PENDING' && (
                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        {canReview && (
                          <>
                            <Button
                              size="sm"
                              disabled={approveMutation.isPending}
                              onClick={() => approveMutation.mutate(req.id)}
                            >
                              <Check className="size-3.5" />
                              Phê duyệt & Cập nhật sổ
                            </Button>

                            <ConfirmActionButton
                              label="Từ chối đề xuất"
                              confirmLabel="Đồng ý từ chối"
                              icon={<X className="size-3.5" />}
                              title="Từ chối đề xuất thay đổi này?"
                              onConfirm={() => rejectMutation.mutate(req.id)}
                              description="Đề xuất sẽ được chuyển sang trạng thái Đã từ chối và thông tin trong sổ gia phả được giữ nguyên."
                            />
                          </>
                        )}

                        {isRequester && canCreateApproval && (
                          <ConfirmActionButton
                            variant="ghost"
                            confirmLabel="Đồng ý hủy"
                            label="Hủy đề xuất của tôi"
                            title="Hủy đề xuất bạn đã gửi?"
                            onConfirm={() => cancelMutation.mutate(req.id)}
                            description="Bạn có chắc muốn rút lại đề xuất này không?"
                          />
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {meta && (
            <PaginationBar
              page={meta.page}
              total={meta.total}
              itemLabel="đề xuất"
              isLoading={isLoading}
              onPageChange={setPage}
              totalPages={meta.totalPages}
            />
          )}
        </>
      )}

      {/* Ngăn kéo gửi đề xuất mới */}
      <Sheet open={showPropose} onOpenChange={setShowPropose}>
        <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-lg">
          <SheetHeader className="border-b px-5 py-4 pr-10">
            <SheetTitle className="text-base font-semibold">
              Gửi đề xuất bổ sung / chỉnh sửa sổ gia phả
            </SheetTitle>
            <SheetDescription className="text-xs sm:text-sm">
              Dành cho thành viên dòng họ gửi thông tin bổ sung lên Trưởng ban gia phả hoặc Trưởng
              chi kiểm tra và phê duyệt.
            </SheetDescription>
          </SheetHeader>

          <form
            className="flex min-h-0 flex-1 flex-col"
            onSubmit={(e) => {
              e.preventDefault();
              if (!genealogyId || !proposedName.trim()) return;
              proposeMutation.mutate();
            }}
          >
            <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto px-5 py-4">
              <FormField required htmlFor="prop-gen" label="Chọn sổ gia phả cần đề xuất">
                <select
                  id="prop-gen"
                  value={genealogyId}
                  className={SELECT_CLASS_NAME}
                  onChange={(e) => setGenealogyId(e.target.value)}
                >
                  <option value="">-- Chọn sổ gia phả --</option>
                  {genealogies.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </FormField>

              <div className="grid gap-3.5 sm:grid-cols-2">
                <FormField htmlFor="prop-entity" label="Mục thông tin cần đề xuất">
                  <select
                    id="prop-entity"
                    value={entityType}
                    className={SELECT_CLASS_NAME}
                    onChange={(e) => setEntityType(e.target.value)}
                  >
                    <option value="Person">Hồ sơ cá nhân</option>
                    <option value="Branch">Chi / nhánh dòng họ</option>
                  </select>
                </FormField>

                <FormField htmlFor="prop-action" label="Hình thức đề xuất">
                  <select
                    id="prop-action"
                    value={actionType}
                    className={SELECT_CLASS_NAME}
                    onChange={(e) => setActionType(e.target.value as ApprovalActionType)}
                  >
                    <option value="CREATE">Thêm mới vào sổ</option>
                    <option value="UPDATE">Chỉnh sửa thông tin</option>
                  </select>
                </FormField>
              </div>

              <FormField
                required
                htmlFor="prop-name"
                label={entityType === 'Branch' ? 'Tên Chi / nhánh đề xuất' : 'Họ và tên cá nhân'}
              >
                <Input
                  required
                  id="prop-name"
                  value={proposedName}
                  placeholder="Nhập họ tên hoặc tên chi nhánh..."
                  onChange={(e) => setProposedName(e.target.value)}
                />
              </FormField>

              <FormField
                htmlFor="prop-reason"
                label="Lý do & Nguồn tư liệu đối chiếu"
                hint="Ghi rõ thuộc chi nào, con của ai hoặc theo cuốn phả nào để Ban quản trị dễ xác minh."
              >
                <Textarea
                  rows={3}
                  value={reason}
                  id="prop-reason"
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Ví dụ: Con thứ 3 của ông Nguyễn Văn B ở Chi Hai..."
                />
              </FormField>
            </div>

            <SheetFooter className="flex-row justify-end gap-2 border-t px-5 py-3.5">
              <Button type="button" variant="outline" onClick={() => setShowPropose(false)}>
                Hủy bỏ
              </Button>
              <Button
                type="submit"
                disabled={!genealogyId || !proposedName.trim() || proposeMutation.isPending}
              >
                {proposeMutation.isPending ? 'Đang gửi đề xuất...' : 'Gửi Ban quản trị duyệt'}
              </Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  );
}
