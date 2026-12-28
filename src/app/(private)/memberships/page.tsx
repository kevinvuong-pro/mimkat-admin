'use client';

import { toast } from 'sonner';
import { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { X, Send, Check, Clock, Search, Shield, Trash2, UserPlus } from 'lucide-react';

import {
  listGenealogies,
  rejectMembership,
  removeMembership,
  updateMembership,
  approveMembership,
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
import { SELECT_CLASS_NAME, ConfirmActionButton } from '@/components/giapha/giapha-shared';
import type { MembershipRole, MembershipStatus, DiscoverGenealogyItem } from '@/types/giapha';

const STATUS_LABEL: Record<MembershipStatus, string> = {
  REJECTED: 'Từ chối',
  APPROVED: 'Đã duyệt',
  PENDING: 'Chờ duyệt',
};

const ROLE_LABEL: Record<MembershipRole, string> = {
  MEMBER: 'Thành viên',
  ADMIN: 'Quản trị viên',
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
  const [activeTab, setActiveTab] = useState<'manage' | 'discover'>('discover');
  const [noteByGenealogy, setNoteByGenealogy] = useState<Record<string, string>>({});
  const [reviewNoteByMember, setReviewNoteByMember] = useState<Record<string, string>>({});

  const discoverQuery = useQuery({
    queryKey: ['memberships', 'discover', search],
    queryFn: () => discoverGenealogies(search || undefined),
  });
  const myGenealogiesQuery = useQuery({
    queryKey: ['genealogies', 'list-for-membership'],
    queryFn: () => listGenealogies({ page: 1, limit: 100 }),
  });

  const manageableGenealogies = useMemo(() => {
    return (myGenealogiesQuery.data?.items ?? []).filter((g) => g.myMembership?.role === 'ADMIN');
  }, [myGenealogiesQuery.data?.items]);

  const cancelMutation = useMutation({
    onError: (err) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể hủy yêu cầu tham gia.')),
    mutationFn: (id: string) => cancelMyMembershipRequest(id),
    onSuccess: () => {
      toast.success('Đã hủy yêu cầu tham gia.');
      void queryClient.invalidateQueries({ queryKey: ['memberships'] });
    },
  });
  const approveMutation = useMutation({
    onError: (err) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể duyệt yêu cầu tham gia.')),
    mutationFn: (payload: { id: string; role?: MembershipRole }) =>
      approveMembership(payload.id, { role: payload.role }),
    onSuccess: () => {
      toast.success('Đã duyệt yêu cầu tham gia dòng họ.');
      void queryClient.invalidateQueries({ queryKey: ['memberships'] });
      void queryClient.invalidateQueries({ queryKey: ['genealogies'] });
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
      void queryClient.invalidateQueries({ queryKey: ['memberships'] });
    },
  });
  const removeMutation = useMutation({
    onError: (err) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể gỡ thành viên khỏi dòng họ.')),
    mutationFn: (id: string) => removeMembership(id),
    onSuccess: () => {
      toast.success('Đã gỡ thành viên khỏi dòng họ.');
      void queryClient.invalidateQueries({ queryKey: ['memberships'] });
    },
  });
  const updateRoleMutation = useMutation({
    onError: (err) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể cập nhật vai trò thành viên.')),
    mutationFn: (payload: { id: string; role: MembershipRole }) =>
      updateMembership(payload.id, { role: payload.role }),
    onSuccess: () => {
      toast.success('Đã cập nhật vai trò thành viên.');
      void queryClient.invalidateQueries({ queryKey: ['memberships'] });
    },
  });
  const requestMutation = useMutation({
    onError: (err) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể gửi yêu cầu tham gia.')),
    mutationFn: (g: DiscoverGenealogyItem) =>
      requestMembership({
        genealogyId: g.id,
        requestNote: noteByGenealogy[g.id] || undefined,
      }),
    onSuccess: () => {
      toast.success('Đã gửi yêu cầu tham gia dòng họ. Vui lòng chờ quản trị viên phê duyệt.');
      void queryClient.invalidateQueries({ queryKey: ['memberships'] });
    },
  });

  const activeManageGenealogyId = selectedGenealogyId || manageableGenealogies[0]?.id || '';

  const manageMembersQuery = useQuery({
    queryKey: ['memberships', 'genealogy', activeManageGenealogyId],
    enabled: Boolean(activeManageGenealogyId) && activeTab === 'manage',
    queryFn: () => listGenealogyMemberships(activeManageGenealogyId),
  });

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Gia nhập dòng họ"
        description="Gửi yêu cầu tham gia gia phả để xem cây gia phả, hoặc xét duyệt thành viên trong phạm vi quản lý."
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
              description="Thử tìm với từ khóa khác hoặc tạo sổ gia phả mới."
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
                            {[
                              g.surname ? `Họ ${g.surname}` : null,
                              g.originPlace,
                              `${g._count.persons} thành viên`,
                            ]
                              .filter(Boolean)
                              .join(' • ')}
                          </p>
                        </div>
                        {status && (
                          <Badge variant={STATUS_BADGE_VARIANT[status]}>
                            {STATUS_LABEL[status]}
                          </Badge>
                        )}
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3 text-sm">
                      {g.description && (
                        <p className="text-muted-foreground text-xs">{g.description}</p>
                      )}

                      {status === 'APPROVED' ? (
                        <div className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                          Bạn đã là thành viên ({ROLE_LABEL[g.myMembership!.role]}).
                        </div>
                      ) : status === 'PENDING' ? (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-muted-foreground flex items-center gap-1.5 text-xs">
                            <Clock className="size-3.5" />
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
                        <div className="space-y-2.5">
                          <Input
                            value={noteByGenealogy[g.id] ?? ''}
                            placeholder="Ghi chú xác minh (ví dụ: con ông A, quê ở...)"
                            onChange={(e) =>
                              setNoteByGenealogy((prev) => ({ ...prev, [g.id]: e.target.value }))
                            }
                          />
                          {status === 'REJECTED' && g.myMembership?.reviewNote && (
                            <p className="text-destructive text-xs">
                              Lý do từ chối trước đó: {g.myMembership.reviewNote}
                            </p>
                          )}
                          <Button
                            size="sm"
                            disabled={requestMutation.isPending}
                            onClick={() => requestMutation.mutate(g)}
                          >
                            <Send className="size-4" />
                            {status === 'REJECTED' ? 'Gửi lại yêu cầu' : 'Xin gia nhập'}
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

      {activeTab === 'manage' && manageableGenealogies.length > 0 && (
        <div className="flex flex-col gap-4">
          <div className="max-w-sm">
            <label className="text-muted-foreground mb-1 block text-xs font-medium">
              Chọn gia phả quản lý
            </label>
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
          </div>

          {manageMembersQuery.isLoading ? (
            <div className="text-muted-foreground rounded-xl border p-6 text-center text-sm">
              Đang tải danh sách thành viên...
            </div>
          ) : manageMembersQuery.isError ? (
            <ErrorState
              title="Không tải được danh sách thành viên"
              description={toFriendlyVietnameseError(
                manageMembersQuery.error,
                'Không tải được danh sách thành viên.',
              )}
            />
          ) : (manageMembersQuery.data?.length ?? 0) === 0 ? (
            <EmptyState
              title="Chưa có thành viên nào"
              description="Chưa có yêu cầu gia nhập hoặc thành viên nào trong gia phả này."
            />
          ) : (
            <div className="space-y-3">
              {manageMembersQuery.data!.map((m) => (
                <Card key={m.id}>
                  <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium">
                          {m.user?.fullName || m.user?.email || m.userId}
                        </span>
                        <Badge variant={STATUS_BADGE_VARIANT[m.status]}>
                          {STATUS_LABEL[m.status]}
                        </Badge>
                        {m.status === 'APPROVED' && (
                          <Badge variant="outline">{ROLE_LABEL[m.role]}</Badge>
                        )}
                      </div>
                      <p className="text-muted-foreground text-xs">{m.user?.email}</p>
                      {m.requestNote && (
                        <p className="text-muted-foreground text-xs">
                          Ghi chú xin gia nhập: {m.requestNote}
                        </p>
                      )}
                    </div>

                    {m.status === 'PENDING' ? (
                      <div className="flex flex-col gap-2 sm:items-end">
                        <Input
                          className="h-8 w-full sm:w-56"
                          placeholder="Ghi chú từ chối (nếu có)"
                          value={reviewNoteByMember[m.id] ?? ''}
                          onChange={(e) =>
                            setReviewNoteByMember((prev) => ({
                              ...prev,
                              [m.id]: e.target.value,
                            }))
                          }
                        />
                        <div className="flex gap-2">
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
                        </div>
                      </div>
                    ) : m.status === 'APPROVED' ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={m.role}
                          className={`${SELECT_CLASS_NAME} h-8 w-36 text-xs`}
                          onChange={(e) =>
                            updateRoleMutation.mutate({
                              id: m.id,
                              role: e.target.value as MembershipRole,
                            })
                          }
                        >
                          <option value="MEMBER">Thành viên</option>
                          <option value="ADMIN">Quản trị viên</option>
                        </select>
                        <ConfirmActionButton
                          label="Gỡ"
                          variant="outline"
                          confirmLabel="Gỡ bỏ"
                          title="Gỡ thành viên khỏi gia phả?"
                          icon={<Trash2 className="size-3.5" />}
                          onConfirm={() => removeMutation.mutate(m.id)}
                          description="Người này sẽ không còn quyền xem cây gia phả này."
                        />
                      </div>
                    ) : null}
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
