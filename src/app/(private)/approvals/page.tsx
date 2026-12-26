'use client';

import { toast } from 'sonner';
import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { X, Plus, Check, ClipboardCheck } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import {
  listBranches,
  listApprovals,
  rejectRequest,
  approveRequest,
  listGenealogies,
  listGenealogyPersons,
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
import type { Gender, ApprovalActionType } from '@/types/giapha';
import { EmptyState, ErrorState } from '@/components/ui/state-display';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';
import { Card, CardTitle, CardHeader, CardContent, CardDescription } from '@/components/ui/card';

const PAGE_SIZE = 15;

function ApprovalsPageContent() {
  const queryClient = useQueryClient();

  const searchParams = useSearchParams();

  const currentUser = useCurrentUserStore((s) => s.currentUser);

  const [page, setPage] = useState(1);
  const [reason, setReason] = useState('');
  const [branchId, setBranchId] = useState('');
  const [hometown, setHometown] = useState('');
  const [birthYear, setBirthYear] = useState('');
  const [deathYear, setDeathYear] = useState('');
  const [mineOnly, setMineOnly] = useState(false);
  const [occupation, setOccupation] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [gender, setGender] = useState<'' | Gender>('');
  const [filterGenealogyId, setFilterGenealogyId] = useState('');
  const [reviewNoteById, setReviewNoteById] = useState<Record<string, string>>({});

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
  const approveMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể phê duyệt đề xuất này.')),
    mutationFn: (payload: { id: string; note?: string }) =>
      approveRequest(payload.id, payload.note?.trim() || 'Đã kiểm tra tư liệu và phê duyệt'),
    onSuccess: () => {
      toast.success('Đã phê duyệt và cập nhật thông tin vào sổ gia phả');
      void queryClient.invalidateQueries({ queryKey: ['approvals'] });
      void queryClient.invalidateQueries({ queryKey: ['persons'] });
      void queryClient.invalidateQueries({ queryKey: ['genealogy-persons'] });
    },
  });

  const initialGenId = searchParams.get('genealogyId') ?? '';
  const initialEntityId = searchParams.get('entityId') ?? '';
  const initialEntityType = searchParams.get('entityType') === 'Branch' ? 'Branch' : 'Person';
  const initialActionType: ApprovalActionType =
    searchParams.get('actionType') === 'UPDATE' ? 'UPDATE' : 'CREATE';
  const initialName = searchParams.get('name') ?? '';

  const [genealogyId, setGenealogyId] = useState(initialGenId);
  const [entityId, setEntityId] = useState(initialEntityId);
  const [proposedName, setProposedName] = useState(initialName);
  const [showPropose, setShowPropose] = useState(Boolean(initialGenId && initialEntityId));
  const [entityType, setEntityType] = useState(initialEntityType);
  const [actionType, setActionType] = useState<ApprovalActionType>(initialActionType);

  const { data: branchesData } = useQuery({
    enabled: Boolean(genealogyId) && showPropose,
    queryKey: ['branches', 'approvals-propose', genealogyId],
    queryFn: () => listBranches(genealogyId),
  });

  const { data: gpData } = useQuery({
    queryKey: ['genealogy-persons', 'approvals-propose', genealogyId],
    enabled:
      Boolean(genealogyId) && showPropose && entityType === 'Person' && actionType === 'UPDATE',
    queryFn: () => listGenealogyPersons(genealogyId, { limit: 100 }),
  });

  const proposeMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể gửi đề xuất mới.')),
    mutationFn: () => {
      const proposedData: Record<string, unknown> =
        entityType === 'Branch'
          ? { name: proposedName.trim() }
          : {
              fullName: proposedName.trim(),
              ...(gender ? { gender } : {}),
              ...(birthYear.trim() ? { birthYear: Number(birthYear) } : {}),
              ...(deathYear.trim() ? { deathYear: Number(deathYear) } : {}),
              ...(hometown.trim() ? { hometown: hometown.trim() } : {}),
              ...(occupation.trim() ? { occupation: occupation.trim() } : {}),
              ...(branchId ? { branchId } : {}),
            };

      return createApprovalRequest({
        actionType,
        entityType,
        genealogyId,
        proposedData,
        branchId: branchId || undefined,
        reason: reason.trim() || undefined,
        entityId: actionType === 'UPDATE' ? entityId || undefined : undefined,
      });
    },
    onSuccess: () => {
      toast.success('Đã gửi đề xuất lên Ban quản trị gia phả');
      setShowPropose(false);
      setEntityId('');
      setBranchId('');
      setProposedName('');
      setGender('');
      setBirthYear('');
      setDeathYear('');
      setHometown('');
      setOccupation('');
      setReason('');
      void queryClient.invalidateQueries({ queryKey: ['approvals'] });
    },
  });

  const permissions = currentUser?.permissions ?? [];
  const canCreateApproval = hasPermission(permissions, 'approvals', 'create');
  const canReviewApprovals = hasPermission(permissions, 'approvals', 'review');

  const items = data?.items ?? [];
  const meta = data?.meta;
  const genealogies = genealogiesData?.items ?? [];
  const branches = branchesData ?? [];
  const personCandidates = gpData?.items ?? [];

  const isSubmitDisabled =
    !genealogyId ||
    !proposedName.trim() ||
    (actionType === 'UPDATE' && !entityId) ||
    proposeMutation.isPending;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Đề xuất & Phê duyệt thay đổi"
        icon={<ClipboardCheck className="size-5" />}
        description="Nơi thành viên dòng họ gửi yêu cầu bổ sung hoặc chỉnh sửa thông tin cá nhân/gia phả để Quản trị viên dòng họ hoặc Quản trị viên chi họ xét duyệt."
        actions={
          canCreateApproval && genealogies.length > 0 ? (
            <Button onClick={() => setShowPropose(true)}>
              <Plus className="size-4" />
              Gửi yêu cầu bổ sung / chỉnh sửa
            </Button>
          ) : undefined
        }
      />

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
            description={
              genealogies.length === 0
                ? 'Bạn cần tham gia và được duyệt vào ít nhất một dòng họ trước khi gửi đề xuất chỉnh sửa gia phả.'
                : 'Thành viên trong họ có thể nhấn “Gửi yêu cầu bổ sung / chỉnh sửa” để đề nghị cập nhật thông tin.'
            }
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
                        {req.branch ? ` • ${req.branch.name}` : ''}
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
                      Người yêu cầu:{' '}
                      <strong className="text-foreground">
                        {req.requester?.fullName || req.requester?.email || 'Thành viên'}
                      </strong>
                      {' • '}Ngày gửi: {new Date(req.createdAt).toLocaleString('vi-VN')}
                      {req.reviewer
                        ? ` • Người xử lý: ${req.reviewer.fullName || req.reviewer.email}`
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

                    {req.reviewNote && (
                      <p className="text-muted-foreground text-xs">
                        Ghi chú xử lý: <span className="text-foreground">{req.reviewNote}</span>
                      </p>
                    )}

                    {req.status === 'PENDING' && (
                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        {canReview && (
                          <>
                            <Input
                              value={reviewNoteById[req.id] ?? ''}
                              className="h-8 w-full text-xs sm:w-56"
                              placeholder="Ghi chú xét duyệt (tùy chọn)"
                              onChange={(e) =>
                                setReviewNoteById((prev) => ({
                                  ...prev,
                                  [req.id]: e.target.value,
                                }))
                              }
                            />
                            <Button
                              size="sm"
                              disabled={approveMutation.isPending}
                              onClick={() =>
                                approveMutation.mutate({
                                  id: req.id,
                                  note: reviewNoteById[req.id],
                                })
                              }
                            >
                              <Check className="size-3.5" />
                              Phê duyệt & Cập nhật sổ
                            </Button>

                            <ConfirmActionButton
                              label="Từ chối đề xuất"
                              confirmLabel="Đồng ý từ chối"
                              icon={<X className="size-3.5" />}
                              title="Từ chối đề xuất thay đổi này?"
                              description="Đề xuất sẽ được chuyển sang trạng thái Đã từ chối và thông tin trong sổ gia phả được giữ nguyên."
                              onConfirm={() =>
                                rejectMutation.mutate({
                                  id: req.id,
                                  note: reviewNoteById[req.id],
                                })
                              }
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

      <Sheet open={showPropose} onOpenChange={setShowPropose}>
        <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-lg">
          <SheetHeader className="border-b px-5 py-4 pr-10">
            <SheetTitle className="text-base font-semibold">
              Gửi yêu cầu bổ sung / chỉnh sửa thông tin gia phả
            </SheetTitle>
            <SheetDescription className="text-xs sm:text-sm">
              Yêu cầu của bạn sẽ được ghi nhận lịch sử và gửi tới Quản trị viên dòng họ hoặc Quản
              trị viên chi họ tương ứng để xét duyệt.
            </SheetDescription>
          </SheetHeader>

          <form
            className="flex min-h-0 flex-1 flex-col"
            onSubmit={(e) => {
              e.preventDefault();
              if (isSubmitDisabled) return;
              proposeMutation.mutate();
            }}
          >
            <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto px-5 py-4">
              <FormField required htmlFor="prop-gen" label="Chọn sổ gia phả">
                <select
                  id="prop-gen"
                  value={genealogyId}
                  className={SELECT_CLASS_NAME}
                  onChange={(e) => {
                    setGenealogyId(e.target.value);
                    setEntityId('');
                    setBranchId('');
                  }}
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
                <FormField htmlFor="prop-entity" label="Loại thông tin">
                  <select
                    id="prop-entity"
                    value={entityType}
                    className={SELECT_CLASS_NAME}
                    onChange={(e) => {
                      setEntityType(e.target.value);
                      setEntityId('');
                    }}
                  >
                    <option value="Person">Thành viên gia phả (Person)</option>
                    <option value="Branch">Chi / nhánh dòng họ</option>
                  </select>
                </FormField>

                <FormField htmlFor="prop-action" label="Hình thức yêu cầu">
                  <select
                    id="prop-action"
                    value={actionType}
                    className={SELECT_CLASS_NAME}
                    onChange={(e) => {
                      setActionType(e.target.value as ApprovalActionType);
                      setEntityId('');
                    }}
                  >
                    <option value="CREATE">Thêm mới vào sổ</option>
                    <option value="UPDATE">Chỉnh sửa thông tin hiện có</option>
                  </select>
                </FormField>
              </div>

              {actionType === 'UPDATE' && genealogyId && (
                <FormField
                  required
                  htmlFor="prop-target"
                  label={
                    entityType === 'Branch'
                      ? 'Chọn chi họ cần chỉnh sửa'
                      : 'Chọn thành viên gia phả cần chỉnh sửa'
                  }
                >
                  <select
                    required
                    id="prop-target"
                    value={entityId}
                    className={SELECT_CLASS_NAME}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setEntityId(nextId);
                      if (entityType === 'Person') {
                        const found = personCandidates.find((gp) => gp.personId === nextId);
                        if (found) {
                          setProposedName(found.person.fullName);
                          setBranchId(found.branchId ?? '');
                        }
                      } else {
                        const foundBranch = branches.find((b) => b.id === nextId);
                        if (foundBranch) setProposedName(foundBranch.name);
                      }
                    }}
                  >
                    <option value="">-- Vui lòng chọn bản ghi cần chỉnh sửa --</option>
                    {entityType === 'Person'
                      ? personCandidates.map((gp) => (
                          <option key={gp.personId} value={gp.personId}>
                            {gp.person.fullName}
                            {gp.generationIndex ? ` (Đời ${gp.generationIndex})` : ''}
                          </option>
                        ))
                      : branches.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name}
                          </option>
                        ))}
                  </select>
                </FormField>
              )}

              {entityType === 'Person' && branches.length > 0 && (
                <FormField htmlFor="prop-branch" label="Thuộc chi họ (tùy chọn)">
                  <select
                    id="prop-branch"
                    value={branchId}
                    className={SELECT_CLASS_NAME}
                    onChange={(e) => setBranchId(e.target.value)}
                  >
                    <option value="">-- Chưa chọn / Giữ nguyên chi họ --</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </FormField>
              )}

              <FormField
                required
                htmlFor="prop-name"
                label={entityType === 'Branch' ? 'Tên Chi / nhánh đề xuất' : 'Họ và tên thành viên'}
              >
                <Input
                  required
                  id="prop-name"
                  value={proposedName}
                  placeholder="Nhập họ tên hoặc tên chi nhánh..."
                  onChange={(e) => setProposedName(e.target.value)}
                />
              </FormField>

              {entityType === 'Person' && (
                <>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <FormField label="Giới tính" htmlFor="prop-gender">
                      <select
                        value={gender}
                        id="prop-gender"
                        className={SELECT_CLASS_NAME}
                        onChange={(e) => setGender(e.target.value as '' | Gender)}
                      >
                        <option value="">-- Không đổi --</option>
                        <option value="MALE">Nam</option>
                        <option value="FEMALE">Nữ</option>
                      </select>
                    </FormField>

                    <FormField label="Năm sinh" htmlFor="prop-birth">
                      <Input
                        type="number"
                        id="prop-birth"
                        value={birthYear}
                        placeholder="VD: 1985"
                        onChange={(e) => setBirthYear(e.target.value)}
                      />
                    </FormField>

                    <FormField label="Năm mất" htmlFor="prop-death">
                      <Input
                        type="number"
                        id="prop-death"
                        value={deathYear}
                        placeholder="Nếu đã mất"
                        onChange={(e) => setDeathYear(e.target.value)}
                      />
                    </FormField>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <FormField label="Quê quán" htmlFor="prop-home">
                      <Input
                        id="prop-home"
                        value={hometown}
                        placeholder="VD: Nam Định"
                        onChange={(e) => setHometown(e.target.value)}
                      />
                    </FormField>

                    <FormField htmlFor="prop-job" label="Nghề nghiệp">
                      <Input
                        id="prop-job"
                        value={occupation}
                        placeholder="VD: Giáo viên"
                        onChange={(e) => setOccupation(e.target.value)}
                      />
                    </FormField>
                  </div>
                </>
              )}

              <FormField
                htmlFor="prop-reason"
                label="Lý do & Nguồn tư liệu đối chiếu"
                hint="Ghi rõ thuộc chi nào, con của ai hoặc căn cứ tư liệu để Ban quản trị dễ xác minh."
              >
                <Textarea
                  rows={3}
                  value={reason}
                  id="prop-reason"
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Ví dụ: Cập nhật năm sinh và quê quán theo sổ phả Chi Thứ..."
                />
              </FormField>
            </div>

            <SheetFooter className="flex-row justify-end gap-2 border-t px-5 py-3.5">
              <Button type="button" variant="outline" onClick={() => setShowPropose(false)}>
                Hủy bỏ
              </Button>
              <Button type="submit" disabled={isSubmitDisabled}>
                {proposeMutation.isPending ? 'Đang gửi yêu cầu...' : 'Gửi Ban quản trị duyệt'}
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
        <div className="text-muted-foreground rounded-xl border p-8 text-center text-sm">
          Đang mở trang đề xuất & phê duyệt...
        </div>
      }
    >
      <ApprovalsPageContent />
    </Suspense>
  );
}
