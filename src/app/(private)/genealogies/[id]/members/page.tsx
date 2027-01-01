'use client';

import { z } from 'zod';
import { toast } from 'sonner';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useParams, useRouter } from 'next/navigation';
import { X, Check, Crown, Users, LogOut, Shield, UserMinus, MoreVertical } from 'lucide-react';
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
  revokeMember,
  leaveGenealogy,
  getGenealogyById,
  updateMemberRole,
  reviewJoinRequest,
  transferOwnership,
  listGenealogyMembers,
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
  AlertDialog,
  AlertDialogTitle,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogContent,
  AlertDialogDescription,
} from '@/components/ui/alert-dialog';
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { Badge } from '@/components/ui/badge';
import { getUserInitials } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  GENEALOGY_ROLE_LABELS,
  MEMBERSHIP_STATUS_LABELS,
} from '@/components/genealogy/genealogy-labels';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { getErrorMessage } from '@/lib/api/error-handler';
import { SearchInput } from '@/components/ui/search-input';
import { PaginationBar } from '@/components/ui/pagination-bar';
import { EmptyState, ErrorState } from '@/components/ui/state-display';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { useKeyboardScrollPadding } from '@/hooks/use-keyboard-scroll-padding';
import { Tabs, TabsList, TabsContent, TabsTrigger } from '@/components/ui/tabs';
import type { GenealogyRole, GenealogyMembershipItem } from '@/types/genealogy';
import { genealogyKeys, invalidateGenealogyScope } from '@/lib/genealogy/query-keys';
import { GenealogyNavTabs, GenealogyAccessDenied } from '@/components/genealogy/genealogy-nav-tabs';

const rejectMemberSchema = z.object({
  rejectionReason: z.string().trim().max(500, 'Lý do từ chối tối đa 500 ký tự'),
});

type RejectMemberFormValues = z.infer<typeof rejectMemberSchema>;

export default function GenealogyMembersPage() {
  const router = useRouter();

  const { id: genealogyId } = useParams<{ id: string }>();

  const queryClient = useQueryClient();

  const rejectForm = useForm<RejectMemberFormValues>({
    defaultValues: { rejectionReason: '' },
    resolver: zodResolver(rejectMemberSchema),
  });

  const [pendingPage, setPendingPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [approvedPage, setApprovedPage] = useState(1);
  const [activeTab, setActiveTab] = useState('members');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);
  const [rejectTarget, setRejectTarget] = useState<null | GenealogyMembershipItem>(null);
  const [revokeTarget, setRevokeTarget] = useState<null | GenealogyMembershipItem>(null);
  const [transferTarget, setTransferTarget] = useState<null | GenealogyMembershipItem>(null);

  const { spacerHeight, spacerClassName, scrollContainerRef } = useKeyboardScrollPadding(
    Boolean(rejectTarget),
  );

  const infoQuery = useQuery({
    queryKey: genealogyKeys.info(genealogyId),
    queryFn: () => getGenealogyById(genealogyId),
  });
  const membersQuery = useQuery({
    placeholderData: keepPreviousData,
    queryKey: genealogyKeys.members(genealogyId, {
      page: approvedPage,
      status: 'APPROVED',
      search: appliedSearch,
    }),
    queryFn: () =>
      listGenealogyMembers(genealogyId, {
        limit: 20,
        page: approvedPage,
        status: 'APPROVED',
        search: appliedSearch || undefined,
      }),
  });

  const leaveMutation = useMutation({
    onError: (err) => toast.error(getErrorMessage(err, 'Không thể rời gia phả')),
    mutationFn: () => leaveGenealogy(genealogyId),
    onSuccess: async () => {
      toast.success('Bạn đã rời gia phả');
      setLeaveConfirmOpen(false);
      await invalidateGenealogyScope(queryClient, genealogyId);
      router.push('/genealogies');
    },
  });

  const isAdmin = infoQuery.data?.myRole === 'OWNER' || infoQuery.data?.myRole === 'ADMIN';
  const isOwner = infoQuery.data?.myRole === 'OWNER';

  const pendingQuery = useQuery({
    enabled: isAdmin,
    placeholderData: keepPreviousData,
    queryKey: genealogyKeys.members(genealogyId, { page: pendingPage, status: 'PENDING' }),
    queryFn: () =>
      listGenealogyMembers(genealogyId, { limit: 20, page: pendingPage, status: 'PENDING' }),
  });

  const refresh = () => {
    void invalidateGenealogyScope(queryClient, genealogyId);
  };

  const reviewMutation = useMutation({
    onError: (err) => toast.error(getErrorMessage(err, 'Không thể xử lý yêu cầu')),
    mutationFn: ({
      reason,
      version,
      decision,
      membershipId,
    }: {
      reason?: string;
      version: number;
      membershipId: string;
      decision: 'APPROVED' | 'REJECTED';
    }) =>
      reviewJoinRequest(genealogyId, membershipId, {
        decision,
        rejectionReason: reason,
        expectedVersion: version,
      }),
    onSuccess: (_, vars) => {
      toast.success(vars.decision === 'APPROVED' ? 'Đã duyệt thành viên' : 'Đã từ chối yêu cầu');
      setRejectTarget(null);
      rejectForm.reset({ rejectionReason: '' });
      refresh();
    },
  });

  const roleMutation = useMutation({
    onError: (err) => toast.error(getErrorMessage(err, 'Không thể đổi vai trò')),
    mutationFn: ({ role, membershipId }: { role: GenealogyRole; membershipId: string }) =>
      updateMemberRole(genealogyId, membershipId, role),
    onSuccess: () => {
      toast.success('Đã cập nhật vai trò');
      refresh();
    },
  });

  const revokeMutation = useMutation({
    onError: (err) => toast.error(getErrorMessage(err, 'Không thể thu hồi thành viên')),
    mutationFn: (membershipId: string) => revokeMember(genealogyId, membershipId),
    onSuccess: () => {
      toast.success('Đã thu hồi quyền tham gia');
      setRevokeTarget(null);
      refresh();
    },
  });

  const transferMutation = useMutation({
    onError: (err) => toast.error(getErrorMessage(err, 'Không thể chuyển quyền sở hữu')),
    mutationFn: (userId: string) => transferOwnership(genealogyId, userId),
    onSuccess: () => {
      toast.success('Đã chuyển quyền sở hữu gia phả');
      setTransferTarget(null);
      refresh();
    },
  });

  const pendingItems = pendingQuery.data?.items ?? [];
  const pendingMeta = pendingQuery.data?.meta;
  const approvedItems = membersQuery.data?.items ?? [];
  const approvedMeta = membersQuery.data?.meta;

  if (infoQuery.isError) {
    return <GenealogyAccessDenied error={infoQuery.error} />;
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        icon={<Users className="size-5" />}
        title={infoQuery.data?.name || 'Thành viên gia phả'}
        description="Quản lý danh sách thành viên, vai trò Chủ sở hữu / Quản trị viên / Thành viên và duyệt yêu cầu tham gia."
        actions={
          infoQuery.data && !isOwner ? (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setLeaveConfirmOpen(true)}
              className="text-destructive hover:text-destructive"
            >
              <LogOut className="mr-1.5 size-4" />
              Rời gia phả
            </Button>
          ) : null
        }
      />

      <GenealogyNavTabs active="members" info={infoQuery.data} genealogyId={genealogyId} />

      <Tabs value={activeTab} className="space-y-4" onValueChange={setActiveTab}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <TabsList className="w-full sm:w-fit">
            <TabsTrigger value="members">
              Tài khoản ({approvedMeta?.total ?? approvedItems.length})
            </TabsTrigger>
            {isAdmin ? (
              <TabsTrigger value="pending" className="gap-1.5">
                Chờ duyệt
                <span
                  className={
                    (pendingMeta?.total ?? pendingItems.length) > 0
                      ? 'rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] leading-none font-semibold text-amber-700 tabular-nums dark:text-amber-300'
                      : 'text-muted-foreground text-[10px] tabular-nums'
                  }
                >
                  {pendingMeta?.total ?? pendingItems.length}
                </span>
              </TabsTrigger>
            ) : null}
          </TabsList>

          {activeTab === 'members' ? (
            <SearchInput
              value={searchInput}
              clearLabel="Xóa tìm kiếm"
              onChange={setSearchInput}
              containerClassName="w-full sm:max-w-xs"
              placeholder="Tìm tài khoản theo tên..."
              onSubmit={() => {
                setAppliedSearch(searchInput.trim());
                setApprovedPage(1);
              }}
              onClear={() => {
                setSearchInput('');
                setAppliedSearch('');
                setApprovedPage(1);
              }}
            />
          ) : null}
        </div>

        <TabsContent value="members" className="space-y-3">
          {membersQuery.isLoading ? (
            <div className="grid gap-3 md:grid-cols-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-[70px] w-full rounded-2xl" />
              ))}
            </div>
          ) : membersQuery.isError ? (
            <ErrorState
              retryLabel="Thử lại"
              title="Không thể tải danh sách thành viên"
              onRetry={() => void membersQuery.refetch()}
              description={getErrorMessage(membersQuery.error)}
            />
          ) : approvedItems.length === 0 ? (
            <Card>
              <EmptyState
                icon={<Users className="size-5" />}
                description={appliedSearch ? 'Hãy thử tìm kiếm với từ khóa khác.' : undefined}
                title={
                  appliedSearch ? 'Không tìm thấy thành viên phù hợp' : 'Chưa có thành viên nào'
                }
                action={
                  appliedSearch ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setSearchInput('');
                        setAppliedSearch('');
                        setApprovedPage(1);
                      }}
                    >
                      Xóa tìm kiếm
                    </Button>
                  ) : undefined
                }
              />
            </Card>
          ) : (
            <>
              <div className="grid min-w-0 gap-3 md:grid-cols-2">
                {approvedItems.map((m) => {
                  const displayName = m.user?.fullName || m.user?.username || m.user?.email || '—';
                  const subtitle =
                    isAdmin && m.user?.email
                      ? m.user.email
                      : m.user?.username
                        ? `@${m.user.username}`
                        : null;
                  const canShowMenu =
                    isAdmin && m.role !== 'OWNER' && (isOwner || m.role === 'MEMBER');
                  const roleClass =
                    m.role === 'OWNER'
                      ? 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                      : m.role === 'ADMIN'
                        ? 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300'
                        : 'text-muted-foreground';

                  return (
                    <Card
                      key={m.id}
                      className="hover:border-primary/35 min-w-0 gap-0 rounded-2xl py-0 transition-all hover:shadow-xs"
                    >
                      <CardContent className="flex min-w-0 items-center justify-between gap-3 px-4 py-3.5">
                        <div className="flex min-w-0 flex-1 items-center gap-3">
                          <Avatar className="ring-border size-10 shrink-0 ring-1">
                            {m.user?.avatar ? (
                              <AvatarImage alt={displayName} src={m.user.avatar} />
                            ) : null}
                            <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
                              {getUserInitials(displayName)}
                            </AvatarFallback>
                          </Avatar>

                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold">{displayName}</p>
                            {subtitle ? (
                              <p className="text-muted-foreground mt-0.5 truncate text-xs">
                                {subtitle}
                              </p>
                            ) : null}
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <Badge variant="outline" className={`gap-1 text-[10px] ${roleClass}`}>
                            {m.role === 'OWNER' ? (
                              <Crown className="size-3 shrink-0" />
                            ) : m.role === 'ADMIN' ? (
                              <Shield className="size-3 shrink-0" />
                            ) : null}
                            {GENEALOGY_ROLE_LABELS[m.role]}
                          </Badge>

                          {canShowMenu ? (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="size-8 shrink-0"
                                  aria-label={`Tùy chọn cho ${displayName}`}
                                >
                                  <MoreVertical className="size-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-50">
                                {isOwner ? (
                                  <>
                                    <DropdownMenuItem
                                      disabled={roleMutation.isPending}
                                      onSelect={() =>
                                        roleMutation.mutate({
                                          membershipId: m.id,
                                          role: m.role === 'ADMIN' ? 'MEMBER' : 'ADMIN',
                                        })
                                      }
                                    >
                                      <Shield className="mr-2 size-4" />
                                      {m.role === 'ADMIN'
                                        ? 'Hạ xuống thành viên'
                                        : 'Cấp quản trị viên'}
                                    </DropdownMenuItem>
                                    <DropdownMenuItem onSelect={() => setTransferTarget(m)}>
                                      <Crown className="mr-2 size-4" />
                                      Chuyển quyền sở hữu
                                    </DropdownMenuItem>
                                    <DropdownMenuSeparator />
                                  </>
                                ) : null}
                                <DropdownMenuItem
                                  variant="destructive"
                                  onSelect={() => setRevokeTarget(m)}
                                >
                                  <UserMinus className="mr-2 size-4" />
                                  Thu hồi quyền
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          ) : null}
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
              {approvedMeta && approvedMeta.totalPages > 1 ? (
                <Card className="py-0">
                  <PaginationBar
                    pageSize={20}
                    page={approvedMeta.page}
                    total={approvedMeta.total}
                    onPageChange={setApprovedPage}
                    isFetching={membersQuery.isFetching}
                    totalPages={approvedMeta.totalPages}
                  />
                </Card>
              ) : null}
            </>
          )}
        </TabsContent>

        {isAdmin ? (
          <TabsContent value="pending" className="space-y-3">
            {pendingQuery.isLoading ? (
              <div className="grid gap-3 md:grid-cols-2">
                {Array.from({ length: 2 }).map((_, i) => (
                  <Skeleton key={i} className="h-32 w-full rounded-2xl" />
                ))}
              </div>
            ) : pendingQuery.isError ? (
              <ErrorState
                retryLabel="Thử lại"
                title="Không thể tải yêu cầu chờ duyệt"
                onRetry={() => void pendingQuery.refetch()}
                description={getErrorMessage(pendingQuery.error)}
              />
            ) : pendingItems.length === 0 ? (
              <Card>
                <EmptyState
                  title="Không có yêu cầu chờ duyệt"
                  icon={<Users className="size-5" />}
                  description="Các yêu cầu xin gia nhập mới sẽ xuất hiện tại đây."
                />
              </Card>
            ) : (
              <>
                <div className="grid min-w-0 gap-3 md:grid-cols-2">
                  {pendingItems.map((req) => {
                    const reqName =
                      req.user?.fullName || req.user?.username || req.user?.email || '—';
                    return (
                      <Card
                        key={req.id}
                        className="flex min-w-0 flex-col gap-0 overflow-hidden rounded-2xl border-amber-500/35 py-0 transition-all hover:shadow-xs"
                      >
                        <CardContent className="flex-1 space-y-3 p-4">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex min-w-0 flex-1 items-center gap-3">
                              <Avatar className="ring-border size-10 shrink-0 ring-1">
                                {req.user?.avatar ? (
                                  <AvatarImage alt={reqName} src={req.user.avatar} />
                                ) : null}
                                <AvatarFallback className="bg-amber-500/10 text-xs font-semibold text-amber-700 dark:text-amber-300">
                                  {getUserInitials(reqName)}
                                </AvatarFallback>
                              </Avatar>
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-semibold">{reqName}</p>
                                {req.user?.email ? (
                                  <p className="text-muted-foreground truncate text-xs">
                                    {req.user.email}
                                  </p>
                                ) : null}
                              </div>
                            </div>
                            <Badge
                              variant="outline"
                              className="shrink-0 border-amber-500/30 bg-amber-500/10 text-[10px] text-amber-700 dark:text-amber-300"
                            >
                              {MEMBERSHIP_STATUS_LABELS[req.status]}
                            </Badge>
                          </div>

                          {req.message ? (
                            <p className="bg-muted/50 rounded-lg px-3 py-2 text-xs leading-relaxed">
                              “{req.message}”
                            </p>
                          ) : null}
                        </CardContent>

                        <div className="bg-muted/20 flex items-center justify-end gap-2 border-t px-4 py-2.5">
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 text-xs"
                            disabled={reviewMutation.isPending}
                            onClick={() => {
                              setRejectTarget(req);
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
                                decision: 'APPROVED',
                                membershipId: req.id,
                                version: req.version,
                              })
                            }
                          >
                            <Check className="mr-1 size-3.5" />
                            Duyệt
                          </Button>
                        </div>
                      </Card>
                    );
                  })}
                </div>
                {pendingMeta && pendingMeta.totalPages > 1 ? (
                  <Card className="py-0">
                    <PaginationBar
                      pageSize={20}
                      page={pendingMeta.page}
                      total={pendingMeta.total}
                      onPageChange={setPendingPage}
                      totalPages={pendingMeta.totalPages}
                      isFetching={pendingQuery.isFetching}
                    />
                  </Card>
                ) : null}
              </>
            )}
          </TabsContent>
        ) : null}
      </Tabs>

      {/* Reject Join Request Sheet */}
      <Sheet open={Boolean(rejectTarget)} onOpenChange={(v) => !v && setRejectTarget(null)}>
        <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
          <SheetHeader className="shrink-0 border-b px-4 py-4 pr-12 sm:px-6">
            <SheetTitle className="text-base">Từ chối yêu cầu tham gia</SheetTitle>
            <SheetDescription className="text-xs sm:text-sm">
              Người gửi:{' '}
              <strong>{rejectTarget?.user?.fullName || rejectTarget?.user?.email}</strong>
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
                  membershipId: rejectTarget.id,
                  version: rejectTarget.version,
                  reason: values.rejectionReason || undefined,
                });
              })}
            >
              <div
                ref={scrollContainerRef}
                className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6"
              >
                <div className="space-y-4">
                  <FormField
                    name="rejectionReason"
                    control={rejectForm.control}
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Lý do từ chối</FormLabel>
                        <FormControl>
                          <Textarea
                            {...field}
                            rows={4}
                            maxLength={500}
                            placeholder="Nhập lý do để người gửi biết cần bổ sung gì..."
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
              <SheetFooter className="shrink-0 flex-row items-center justify-end gap-2 border-t px-4 py-3 sm:px-6">
                <Button
                  type="button"
                  variant="outline"
                  disabled={reviewMutation.isPending}
                  onClick={() => setRejectTarget(null)}
                >
                  Hủy
                </Button>
                <Button type="submit" variant="destructive" disabled={reviewMutation.isPending}>
                  {reviewMutation.isPending ? 'Đang xử lý...' : 'Xác nhận từ chối'}
                </Button>
              </SheetFooter>
            </form>
          </Form>
        </SheetContent>
      </Sheet>

      {/* Revoke Member Confirmation */}
      <AlertDialog
        open={Boolean(revokeTarget)}
        onOpenChange={(v) => !v && !revokeMutation.isPending && setRevokeTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xác nhận thu hồi quyền thành viên?</AlertDialogTitle>
            <AlertDialogDescription>
              Bạn sắp thu hồi quyền tham gia của{' '}
              <strong>
                {revokeTarget?.user?.fullName ||
                  revokeTarget?.user?.username ||
                  revokeTarget?.user?.email}
              </strong>
              . Liên kết tài khoản với hồ sơ thành viên trong cây và các đề xuất đang chờ của người
              này sẽ được hủy tự động.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={revokeMutation.isPending}>Hủy</AlertDialogCancel>
            <AlertDialogAction
              disabled={revokeMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(e) => {
                e.preventDefault();
                if (revokeTarget) revokeMutation.mutate(revokeTarget.id);
              }}
            >
              {revokeMutation.isPending ? 'Đang thu hồi...' : 'Xác nhận thu hồi'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Transfer Ownership Confirmation */}
      <AlertDialog
        open={Boolean(transferTarget)}
        onOpenChange={(v) => !v && !transferMutation.isPending && setTransferTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xác nhận chuyển quyền Chủ sở hữu?</AlertDialogTitle>
            <AlertDialogDescription>
              Bạn sắp chuyển quyền Chủ sở hữu cho{' '}
              <strong>{transferTarget?.user?.fullName || transferTarget?.user?.email}</strong>. Sau
              khi chuyển, bạn sẽ trở thành Quản trị viên của gia phả này.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={transferMutation.isPending}>Hủy</AlertDialogCancel>
            <AlertDialogAction
              disabled={transferMutation.isPending}
              onClick={(e) => {
                e.preventDefault();
                if (transferTarget) transferMutation.mutate(transferTarget.userId);
              }}
            >
              {transferMutation.isPending ? 'Đang chuyển quyền...' : 'Xác nhận chuyển quyền'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Voluntary Leave Genealogy Confirmation */}
      <AlertDialog
        open={leaveConfirmOpen}
        onOpenChange={(v) => !leaveMutation.isPending && setLeaveConfirmOpen(v)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Rời khỏi gia phả này?</AlertDialogTitle>
            <AlertDialogDescription>
              Sau khi rời gia phả, bạn sẽ không còn quyền xem cây gia phả, tài liệu và dấu mốc cho
              đến khi gửi yêu cầu gia nhập lại và được phê duyệt.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={leaveMutation.isPending}>Hủy</AlertDialogCancel>
            <AlertDialogAction
              disabled={leaveMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(e) => {
                e.preventDefault();
                leaveMutation.mutate();
              }}
            >
              {leaveMutation.isPending ? 'Đang xử lý...' : 'Xác nhận rời gia phả'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
