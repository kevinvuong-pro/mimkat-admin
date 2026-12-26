'use client';

import { toast } from 'sonner';
import { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { X, Send, Check, Clock, Users, Search, Shield, Trash2, UserPlus } from 'lucide-react';

import {
  listBranches,
  listGenealogies,
  rejectMembership,
  removeMembership,
  updateMembership,
  approveMembership,
  listMyMemberships,
  requestMembership,
  discoverGenealogies,
  listGenealogyMemberships,
  cancelMyMembershipRequest,
} from '@/services/giapha';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { toFriendlyVietnameseError } from '@/lib/giapha/vn-labels';
import { EmptyState, ErrorState } from '@/components/ui/state-display';
import { Card, CardTitle, CardHeader, CardContent } from '@/components/ui/card';
import { FormField, SELECT_CLASS_NAME } from '@/components/giapha/giapha-shared';
import type { MembershipRole, MembershipStatus, DiscoverGenealogyItem } from '@/types/giapha';

const STATUS_LABEL: Record<MembershipStatus, string> = {
  REJECTED: 'Từ chối',
  APPROVED: 'Đã duyệt',
  PENDING: 'Chờ duyệt',
};

const ROLE_LABEL: Record<MembershipRole, string> = {
  MEMBER: 'Thành viên',
  BRANCH_ADMIN: 'Quản trị chi họ',
  GENEALOGY_ADMIN: 'Quản trị dòng họ',
};

const STATUS_BADGE_VARIANT: Record<MembershipStatus, 'default' | 'secondary' | 'destructive'> = {
  APPROVED: 'default',
  PENDING: 'secondary',
  REJECTED: 'destructive',
};

export default function MembershipsPage() {
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [selectedGenealogyId, setSelectedGenealogyId] = useState('');
  const [selectedBranchByGenealogy, setSelectedBranchByGenealogy] = useState<
    Record<string, string>
  >({});
  const [noteByGenealogy, setNoteByGenealogy] = useState<Record<string, string>>({});
  const [activeTab, setActiveTab] = useState<'my' | 'manage' | 'discover'>('discover');
  const [reviewNoteByMember, setReviewNoteByMember] = useState<Record<string, string>>({});

  const myMembershipsQuery = useQuery({
    queryKey: ['memberships', 'my'],
    queryFn: () => listMyMemberships(),
  });
  const discoverQuery = useQuery({
    queryKey: ['memberships', 'discover', search],
    queryFn: () => discoverGenealogies(search || undefined),
  });
  const myGenealogiesQuery = useQuery({
    queryKey: ['genealogies', 'list-for-membership'],
    queryFn: () => listGenealogies({ page: 1, limit: 100 }),
  });

  const manageableGenealogies = useMemo(() => {
    return (myGenealogiesQuery.data?.items ?? []).filter(
      (g) =>
        (g as { myMembership?: { role?: MembershipRole } }).myMembership?.role ===
          'GENEALOGY_ADMIN' ||
        (g as { myMembership?: { role?: MembershipRole } }).myMembership?.role === 'BRANCH_ADMIN',
    );
  }, [myGenealogiesQuery.data?.items]);

  const cancelMutation = useMutation({
    onError: (err) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể hủy yêu cầu tham gia.')),
    mutationFn: (id: string) => cancelMyMembershipRequest(id),
    onSuccess: () => {
      toast.success('Đã hủy yêu cầu tham gia.');
      queryClient.invalidateQueries({ queryKey: ['memberships'] });
    },
  });
  const approveMutation = useMutation({
    onError: (err) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể duyệt yêu cầu tham gia.')),
    mutationFn: (payload: { id: string; branchId?: string; role?: MembershipRole }) =>
      approveMembership(payload.id, {
        role: payload.role,
        branchId: payload.branchId,
      }),
    onSuccess: () => {
      toast.success('Đã duyệt yêu cầu tham gia dòng họ.');
      queryClient.invalidateQueries({ queryKey: ['memberships'] });
      queryClient.invalidateQueries({ queryKey: ['genealogies'] });
    },
  });
  const rejectMutation = useMutation({
    onError: (err) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể từ chối yêu cầu tham gia.')),
    mutationFn: (payload: { id: string; reviewNote?: string }) =>
      rejectMembership(payload.id, {
        reviewNote: payload.reviewNote?.trim() || 'Chưa đủ thông tin xác minh',
      }),
    onSuccess: () => {
      toast.success('Đã từ chối yêu cầu tham gia.');
      queryClient.invalidateQueries({ queryKey: ['memberships'] });
    },
  });
  const removeMutation = useMutation({
    onError: (err) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể gỡ thành viên khỏi dòng họ.')),
    mutationFn: (id: string) => removeMembership(id),
    onSuccess: () => {
      toast.success('Đã gỡ thành viên khỏi dòng họ.');
      queryClient.invalidateQueries({ queryKey: ['memberships'] });
    },
  });
  const updateRoleMutation = useMutation({
    onError: (err) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể cập nhật vai trò thành viên.')),
    mutationFn: (payload: { id: string; role: MembershipRole; branchId?: null | string }) =>
      updateMembership(payload.id, { role: payload.role, branchId: payload.branchId }),
    onSuccess: () => {
      toast.success('Đã cập nhật vai trò thành viên.');
      queryClient.invalidateQueries({ queryKey: ['memberships'] });
    },
  });
  const requestMutation = useMutation({
    onError: (err) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể gửi yêu cầu tham gia.')),
    mutationFn: (g: DiscoverGenealogyItem) =>
      requestMembership({
        genealogyId: g.id,
        requestNote: noteByGenealogy[g.id] || undefined,
        branchId: selectedBranchByGenealogy[g.id] || undefined,
      }),
    onSuccess: () => {
      toast.success('Đã gửi yêu cầu tham gia dòng họ. Vui lòng chờ quản trị viên phê duyệt.');
      queryClient.invalidateQueries({ queryKey: ['memberships'] });
    },
  });

  const activeManageGenealogyId = selectedGenealogyId || manageableGenealogies[0]?.id || '';
  const activeManageRole = (
    manageableGenealogies.find((g) => g.id === activeManageGenealogyId) as
      | undefined
      | { myMembership?: { role?: MembershipRole } }
  )?.myMembership?.role;
  const isGenealogyAdmin = activeManageRole === 'GENEALOGY_ADMIN';

  const manageMembersQuery = useQuery({
    queryKey: ['memberships', 'genealogy', activeManageGenealogyId],
    enabled: Boolean(activeManageGenealogyId) && activeTab === 'manage',
    queryFn: () => listGenealogyMemberships(activeManageGenealogyId),
  });

  const manageBranchesQuery = useQuery({
    enabled: Boolean(activeManageGenealogyId) && activeTab === 'manage',
    queryKey: ['branches', 'memberships-manage', activeManageGenealogyId],
    queryFn: () => listBranches(activeManageGenealogyId),
  });

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Gia nhập dòng họ"
        description="Gửi yêu cầu tham gia dòng họ/chi họ để xem cây gia phả, hoặc xét duyệt thành viên trong phạm vi quản lý."
      />

      <div className="flex flex-wrap gap-2 border-b pb-3">
        <Button
          size="sm"
          type="button"
          onClick={() => setActiveTab('discover')}
          variant={activeTab === 'discover' ? 'default' : 'outline'}
        >
          <UserPlus className="size-4" />
          Tìm & Xin gia nhập
        </Button>
        <Button
          size="sm"
          type="button"
          onClick={() => setActiveTab('my')}
          variant={activeTab === 'my' ? 'default' : 'outline'}
        >
          <Users className="size-4" />
          Dòng họ của tôi ({myMembershipsQuery.data?.length ?? 0})
        </Button>
        {manageableGenealogies.length > 0 && (
          <Button
            size="sm"
            type="button"
            onClick={() => setActiveTab('manage')}
            variant={activeTab === 'manage' ? 'default' : 'outline'}
          >
            <Shield className="size-4" />
            Quản lý & Xét duyệt
          </Button>
        )}
      </div>

      {activeTab === 'discover' && (
        <div className="flex flex-col gap-4">
          <div className="relative max-w-md">
            <Search className="text-muted-foreground absolute top-2.5 left-3 size-4" />
            <Input
              value={search}
              className="pl-9"
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm theo tên dòng họ, họ, quê quán..."
            />
          </div>

          {discoverQuery.isLoading ? (
            <div className="text-muted-foreground rounded-xl border p-6 text-center text-sm">
              Đang tải danh sách dòng họ...
            </div>
          ) : discoverQuery.isError ? (
            <ErrorState
              title="Không tải được danh sách dòng họ"
              description={toFriendlyVietnameseError(
                discoverQuery.error,
                'Không tải được danh sách dòng họ.',
              )}
            />
          ) : (discoverQuery.data?.length ?? 0) === 0 ? (
            <EmptyState
              title="Chưa có dòng họ phù hợp"
              description="Thử tìm với từ khóa khác hoặc tạo sổ gia phả mới nếu bạn là người đứng đầu dòng họ."
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {discoverQuery.data!.map((g) => {
                const status = g.myMembership?.status;
                return (
                  <Card key={g.id}>
                    <CardHeader className="pb-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <CardTitle className="text-base">{g.name}</CardTitle>
                          <p className="text-muted-foreground text-xs">
                            {g.surname ? `Họ ${g.surname}` : 'Gia phả Việt Nam'}
                            {g.originPlace ? ` • Quê quán: ${g.originPlace}` : ''}
                            {` • ${g._count.branches} chi họ`}
                          </p>
                        </div>
                        {status && (
                          <Badge variant={STATUS_BADGE_VARIANT[status]}>
                            {STATUS_LABEL[status]}
                          </Badge>
                        )}
                      </div>
                    </CardHeader>
                    <CardContent className="flex flex-col gap-3">
                      {g.description && (
                        <p className="text-muted-foreground line-clamp-2 text-sm">
                          {g.description}
                        </p>
                      )}

                      {status === 'APPROVED' ? (
                        <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
                          Bạn đã là {ROLE_LABEL[g.myMembership!.role]} của dòng họ này.
                        </p>
                      ) : status === 'PENDING' ? (
                        <div className="flex items-center justify-between gap-2 rounded-lg border p-2.5 text-sm">
                          <span className="text-muted-foreground flex items-center gap-1.5">
                            <Clock className="size-4" />
                            Đang chờ quản trị viên xét duyệt
                          </span>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={cancelMutation.isPending}
                            onClick={() => cancelMutation.mutate(g.myMembership!.id)}
                          >
                            Hủy yêu cầu
                          </Button>
                        </div>
                      ) : (
                        <div className="flex flex-col gap-2.5">
                          {g.branches.length > 0 && (
                            <FormField label="Chọn chi họ (tùy chọn)">
                              <select
                                className={SELECT_CLASS_NAME}
                                value={selectedBranchByGenealogy[g.id] ?? ''}
                                onChange={(e) =>
                                  setSelectedBranchByGenealogy((prev) => ({
                                    ...prev,
                                    [g.id]: e.target.value,
                                  }))
                                }
                              >
                                <option value="">Chung toàn dòng họ</option>
                                {g.branches.map((b) => (
                                  <option key={b.id} value={b.id}>
                                    {b.name}
                                  </option>
                                ))}
                              </select>
                            </FormField>
                          )}
                          <FormField label="Lời nhắn giới thiệu">
                            <Input
                              value={noteByGenealogy[g.id] ?? ''}
                              placeholder="Ví dụ: Con cháu chi thứ, xin phép tham gia..."
                              onChange={(e) =>
                                setNoteByGenealogy((prev) => ({
                                  ...prev,
                                  [g.id]: e.target.value,
                                }))
                              }
                            />
                          </FormField>
                          <Button
                            size="sm"
                            disabled={requestMutation.isPending}
                            onClick={() => requestMutation.mutate(g)}
                          >
                            <Send className="size-4" />
                            {status === 'REJECTED'
                              ? 'Gửi lại yêu cầu gia nhập'
                              : 'Gửi yêu cầu tham gia'}
                          </Button>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === 'my' && (
        <div className="flex flex-col gap-3">
          {myMembershipsQuery.isLoading ? (
            <div className="text-muted-foreground rounded-xl border p-6 text-center text-sm">
              Đang tải danh sách thành viên...
            </div>
          ) : (myMembershipsQuery.data?.length ?? 0) === 0 ? (
            <EmptyState
              title="Bạn chưa tham gia dòng họ nào"
              description="Chuyển sang mục Tìm & Xin gia nhập để gửi yêu cầu tham gia dòng họ của bạn."
            />
          ) : (
            myMembershipsQuery.data!.map((m) => (
              <Card key={m.id}>
                <CardContent className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{m.genealogy?.name ?? 'Dòng họ'}</span>
                      <Badge variant={STATUS_BADGE_VARIANT[m.status]}>
                        {STATUS_LABEL[m.status]}
                      </Badge>
                      <Badge variant="outline">{ROLE_LABEL[m.role]}</Badge>
                    </div>
                    <p className="text-muted-foreground mt-1 text-xs">
                      {m.branch ? `Chi họ: ${m.branch.name}` : 'Phạm vi: Toàn dòng họ'}
                      {m.reviewNote ? ` • Phản hồi: ${m.reviewNote}` : ''}
                    </p>
                  </div>
                  {m.status === 'PENDING' && (
                    <Button size="sm" variant="outline" onClick={() => cancelMutation.mutate(m.id)}>
                      Hủy yêu cầu
                    </Button>
                  )}
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}

      {activeTab === 'manage' && (
        <div className="flex flex-col gap-4">
          <div className="max-w-sm">
            <FormField label="Chọn dòng họ quản lý">
              <select
                className={SELECT_CLASS_NAME}
                value={activeManageGenealogyId}
                onChange={(e) => setSelectedGenealogyId(e.target.value)}
              >
                {manageableGenealogies.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          {manageMembersQuery.isLoading ? (
            <div className="text-muted-foreground rounded-xl border p-6 text-center text-sm">
              Đang tải danh sách yêu cầu và thành viên...
            </div>
          ) : (manageMembersQuery.data?.length ?? 0) === 0 ? (
            <EmptyState
              title="Chưa có thành viên hoặc yêu cầu nào"
              description="Các yêu cầu gia nhập dòng họ sẽ xuất hiện tại đây để bạn xét duyệt."
            />
          ) : (
            <div className="flex flex-col gap-3">
              {manageMembersQuery.data!.map((m) => (
                <Card key={m.id}>
                  <CardContent className="flex flex-col gap-3 py-4 lg:flex-row lg:items-center lg:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">
                          {m.user?.fullName || m.user?.email || 'Người dùng'}
                        </span>
                        <Badge variant={STATUS_BADGE_VARIANT[m.status]}>
                          {STATUS_LABEL[m.status]}
                        </Badge>
                        <Badge variant="outline">{ROLE_LABEL[m.role]}</Badge>
                      </div>
                      <p className="text-muted-foreground mt-0.5 text-xs">
                        {m.user?.email}
                        {m.branch ? ` • Chi họ: ${m.branch.name}` : ' • Toàn dòng họ'}
                      </p>
                      {m.requestNote && <p className="mt-1 text-sm">Lời nhắn: {m.requestNote}</p>}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {m.status === 'PENDING' && (
                        <>
                          <Input
                            className="h-8 w-52 text-xs"
                            value={reviewNoteByMember[m.id] ?? ''}
                            placeholder="Ghi chú duyệt/từ chối (tùy chọn)"
                            onChange={(e) =>
                              setReviewNoteByMember((prev) => ({
                                ...prev,
                                [m.id]: e.target.value,
                              }))
                            }
                          />
                          <Button
                            size="sm"
                            disabled={approveMutation.isPending}
                            onClick={() => approveMutation.mutate({ id: m.id, role: 'MEMBER' })}
                          >
                            <Check className="size-4" />
                            Duyệt
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            disabled={rejectMutation.isPending}
                            onClick={() =>
                              rejectMutation.mutate({
                                id: m.id,
                                reviewNote: reviewNoteByMember[m.id],
                              })
                            }
                          >
                            <X className="size-4" />
                            Từ chối
                          </Button>
                        </>
                      )}
                      {m.status === 'APPROVED' && isGenealogyAdmin && (
                        <>
                          <select
                            aria-label="Chọn chi họ"
                            value={m.branchId ?? ''}
                            className={`${SELECT_CLASS_NAME} h-8 w-auto text-xs`}
                            onChange={(e) =>
                              updateRoleMutation.mutate({
                                id: m.id,
                                role: m.role,
                                branchId: e.target.value || null,
                              })
                            }
                          >
                            <option value="">Toàn dòng họ</option>
                            {(manageBranchesQuery.data ?? []).map((b) => (
                              <option key={b.id} value={b.id}>
                                {b.name}
                              </option>
                            ))}
                          </select>
                          <select
                            value={m.role}
                            aria-label="Chọn vai trò"
                            className={`${SELECT_CLASS_NAME} h-8 w-auto text-xs`}
                            onChange={(e) =>
                              updateRoleMutation.mutate({
                                id: m.id,
                                branchId: m.branchId,
                                role: e.target.value as MembershipRole,
                              })
                            }
                          >
                            <option value="MEMBER">Thành viên</option>
                            <option value="BRANCH_ADMIN">Quản trị chi họ</option>
                            <option value="GENEALOGY_ADMIN">Quản trị dòng họ</option>
                          </select>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => removeMutation.mutate(m.id)}
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
