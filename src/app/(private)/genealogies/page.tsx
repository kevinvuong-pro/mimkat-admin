'use client';

import {
  Plus,
  Crown,
  Users,
  Pencil,
  Shield,
  Trash2,
  GitFork,
  ArrowRight,
  MoreVertical,
} from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query';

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
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { PageHeader } from '@/components/ui/page-header';
import { getErrorMessage } from '@/lib/api/error-handler';
import { SearchInput } from '@/components/ui/search-input';
import { canCreateGenealogy } from '@/lib/auth/permissions';
import { PaginationBar } from '@/components/ui/pagination-bar';
import { invalidateGenealogyScope } from '@/lib/genealogy/query-keys';
import { EmptyState, ErrorState } from '@/components/ui/state-display';
import { GenealogyMonogram } from '@/components/genealogy/person-avatar';
import type { GenealogyRole, GenealogySummary } from '@/types/genealogy';
import { deleteGenealogy, listMyGenealogies } from '@/services/genealogy';
import { GENEALOGY_ROLE_LABELS } from '@/components/genealogy/genealogy-labels';
import { GenealogyFormSheet } from '@/components/genealogy/genealogy-form-sheet';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';

export default function GenealogiesPage() {
  const queryClient = useQueryClient();

  const permissions = useCurrentUserStore((state) => state.currentUser?.permissions ?? []);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);
  const [formOpen, setFormOpen] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [editing, setEditing] = useState<null | GenealogySummary>(null);
  const [deleting, setDeleting] = useState<null | GenealogySummary>(null);
  const [roleFilter, setRoleFilter] = useState<'ALL' | GenealogyRole>('ALL');

  const query = useQuery({
    placeholderData: keepPreviousData,
    queryKey: ['genealogies', 'mine', page, pageSize, appliedSearch, roleFilter],
    queryFn: () =>
      listMyGenealogies({
        page,
        limit: pageSize,
        search: appliedSearch || undefined,
        role: roleFilter === 'ALL' ? undefined : roleFilter,
      }),
  });

  const deleteMutation = useMutation({
    onError: (err) => toast.error(getErrorMessage(err, 'Không thể xóa gia phả')),
    mutationFn: (id: string) => deleteGenealogy(id),
    onSuccess: (_, id) => {
      toast.success('Đã xóa gia phả');
      setDeleting(null);
      void invalidateGenealogyScope(queryClient, id);
    },
  });

  const allowCreate = canCreateGenealogy(permissions);

  const items = query.data?.items ?? [];
  const meta = query.data?.meta;

  return (
    <div className="@container/main flex min-w-0 flex-col gap-6">
      <PageHeader
        title="Dòng họ"
        icon={<GitFork className="size-5" />}
        description="Các gia phả bạn đã tham gia và được phê duyệt. Mọi dữ liệu đều được bảo mật riêng tư."
        actions={
          <div className="flex flex-wrap gap-2">
            {allowCreate ? (
              <Button
                size="sm"
                onClick={() => {
                  setEditing(null);
                  setFormOpen(true);
                }}
              >
                <Plus className="mr-1.5 size-4" />
                Tạo gia phả
              </Button>
            ) : null}
          </div>
        }
      />

      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <SearchInput
          value={searchInput}
          clearLabel="Xóa tìm kiếm"
          onChange={setSearchInput}
          placeholder="Tìm theo tên hoặc mô tả..."
          containerClassName="min-w-0 flex-1 sm:max-w-sm"
          onSubmit={() => {
            setAppliedSearch(searchInput.trim());
            setPage(1);
          }}
          onClear={() => {
            setSearchInput('');
            setAppliedSearch('');
            setPage(1);
          }}
        />
        <Select
          value={roleFilter}
          onValueChange={(v) => {
            setRoleFilter(v as 'ALL' | GenealogyRole);
            setPage(1);
          }}
        >
          <SelectTrigger
            aria-label="Lọc theo vai trò"
            className="bg-surface-elevated w-[138px] shrink-0 sm:w-[190px]"
          >
            <SelectValue placeholder="Vai trò của bạn" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Tất cả vai trò</SelectItem>
            <SelectItem value="OWNER">Chủ sở hữu</SelectItem>
            <SelectItem value="ADMIN">Quản trị viên</SelectItem>
            <SelectItem value="MEMBER">Thành viên</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {query.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-48 rounded-2xl" />
          ))}
        </div>
      ) : query.isError ? (
        <ErrorState
          retryLabel="Thử lại"
          onRetry={() => void query.refetch()}
          title="Không thể tải danh sách gia phả"
          description={getErrorMessage(
            query.error,
            'Đã xảy ra lỗi khi tải danh sách gia phả. Vui lòng thử lại.',
          )}
        />
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            title="Chưa tìm thấy gia phả nào"
            icon={<GitFork className="size-5" />}
            description={
              appliedSearch || roleFilter !== 'ALL'
                ? 'Hãy thử xóa bộ lọc hoặc tìm kiếm với từ khóa khác.'
                : allowCreate
                  ? 'Bắt đầu bằng cách tạo gia phả đầu tiên của dòng họ.'
                  : 'Vào mục Gia nhập để tìm kiếm và gửi yêu cầu tham gia.'
            }
            action={
              appliedSearch || roleFilter !== 'ALL' ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setSearchInput('');
                    setAppliedSearch('');
                    setRoleFilter('ALL');
                    setPage(1);
                  }}
                >
                  Xóa bộ lọc
                </Button>
              ) : allowCreate ? (
                <Button
                  size="sm"
                  onClick={() => {
                    setEditing(null);
                    setFormOpen(true);
                  }}
                >
                  <Plus className="mr-1.5 size-4" />
                  Tạo gia phả đầu tiên
                </Button>
              ) : (
                <Button asChild size="sm" variant="outline">
                  <Link href="/discover">Khám phá gia phả</Link>
                </Button>
              )
            }
          />
        </Card>
      ) : (
        <>
          <div className="grid min-w-0 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((g) => {
              const canManage = g.myRole === 'OWNER' || g.myRole === 'ADMIN';
              const roleBadgeClass =
                g.myRole === 'OWNER'
                  ? 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                  : g.myRole === 'ADMIN'
                    ? 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300'
                    : 'text-muted-foreground';
              return (
                <Card
                  key={g.id}
                  className="group hover:border-primary/35 relative flex min-w-0 flex-col gap-0 overflow-hidden rounded-2xl py-0 transition-all hover:shadow-xs"
                >
                  <div className="from-primary/70 via-primary/35 h-1.5 w-full bg-gradient-to-r to-transparent" />
                  <div className="flex flex-1 flex-col p-4 sm:p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        <GenealogyMonogram name={g.name} avatar={g.avatar} />
                        <div className="min-w-0">
                          <Badge
                            variant="outline"
                            className={`mb-1 gap-1 text-[10px] ${roleBadgeClass}`}
                          >
                            {g.myRole === 'OWNER' ? (
                              <Crown className="size-3 shrink-0" />
                            ) : g.myRole === 'ADMIN' ? (
                              <Shield className="size-3 shrink-0" />
                            ) : null}
                            {GENEALOGY_ROLE_LABELS[g.myRole]}
                          </Badge>
                          <h3
                            title={g.name}
                            className="truncate text-base font-semibold tracking-tight"
                          >
                            {g.name}
                          </h3>
                        </div>
                      </div>
                      {canManage ? (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="size-8 shrink-0"
                              aria-label={`Tùy chọn gia phả ${g.name}`}
                            >
                              <MoreVertical className="size-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-36">
                            <DropdownMenuItem
                              onSelect={() => {
                                setEditing(g);
                                setFormOpen(true);
                              }}
                            >
                              <Pencil className="mr-1 size-4" />
                              Chỉnh sửa
                            </DropdownMenuItem>
                            {g.myRole === 'OWNER' ? (
                              <>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  variant="destructive"
                                  onSelect={() => setDeleting(g)}
                                >
                                  <Trash2 className="mr-1 size-4" />
                                  Xóa gia phả
                                </DropdownMenuItem>
                              </>
                            ) : null}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      ) : null}
                    </div>

                    <p className="text-muted-foreground mt-3 line-clamp-2 text-xs leading-relaxed">
                      {g.description || 'Chưa có lời giới thiệu cho gia phả này.'}
                    </p>
                  </div>

                  <div className="bg-muted/20 text-muted-foreground mt-auto flex items-center justify-between gap-2 border-t px-4 py-2.5 text-xs sm:px-5">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="inline-flex shrink-0 items-center gap-1 tabular-nums">
                        <Users className="size-3.5" />
                        {g.personsCount} người
                      </span>
                      <span className="truncate tabular-nums">{g.membersCount} tài khoản</span>
                    </div>
                    <Link
                      href={`/genealogies/${g.id}`}
                      className="text-primary inline-flex shrink-0 items-center gap-1 font-medium hover:underline"
                    >
                      Mở cây
                      <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                    </Link>
                  </div>
                </Card>
              );
            })}
          </div>

          {meta && meta.totalPages > 1 ? (
            <Card className="py-0">
              <PaginationBar
                page={meta.page}
                total={meta.total}
                pageSize={pageSize}
                onPageChange={setPage}
                totalPages={meta.totalPages}
                isFetching={query.isFetching}
                pageSizeOptions={[12, 24, 48]}
                onPageSizeChange={(size) => {
                  setPageSize(size);
                  setPage(1);
                }}
              />
            </Card>
          ) : null}
        </>
      )}

      <GenealogyFormSheet
        open={formOpen}
        initial={editing}
        onOpenChange={setFormOpen}
        onSaved={() => void invalidateGenealogyScope(queryClient, editing?.id)}
      />

      <AlertDialog
        open={Boolean(deleting)}
        onOpenChange={(v) => !v && !deleteMutation.isPending && setDeleting(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xác nhận xóa gia phả?</AlertDialogTitle>
            <AlertDialogDescription>
              Bạn có chắc chắn muốn xóa gia phả <strong>{deleting?.name}</strong> không? Dữ liệu cây
              gia phả, dấu mốc và tài liệu bên trong sẽ bị ẩn khỏi danh sách.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMutation.isPending}>Hủy</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleteMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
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
