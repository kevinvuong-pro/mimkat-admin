'use client';

import Link from 'next/link';
import { toast } from 'sonner';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Users, MapPin, Pencil, Trash2, BookOpen, MoreVertical } from 'lucide-react';

import {
  createGenealogy,
  deleteGenealogy,
  listGenealogies,
  updateGenealogy,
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
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import type { GenealogyItem } from '@/types/giapha';
import { hasPermission } from '@/lib/auth/permissions';
import { PageHeader } from '@/components/ui/page-header';
import { SearchInput } from '@/components/ui/search-input';
import { toFriendlyVietnameseError } from '@/lib/giapha/vn-labels';
import { EmptyState, ErrorState } from '@/components/ui/state-display';
import { FormField, PaginationBar } from '@/components/giapha/giapha-shared';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';
import { Card, CardTitle, CardHeader, CardContent, CardDescription } from '@/components/ui/card';

const PAGE_SIZE = 12;

export default function GenealogiesPage() {
  const router = useRouter();

  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [name, setName] = useState('');
  const [search, setSearch] = useState('');
  const [surname, setSurname] = useState('');
  const [description, setDescription] = useState('');
  const [originPlace, setOriginPlace] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [editingGenealogy, setEditingGenealogy] = useState<null | GenealogyItem>(null);
  const [deletingGenealogy, setDeletingGenealogy] = useState<null | GenealogyItem>(null);

  const { data, error, isError, refetch, isLoading } = useQuery({
    queryKey: ['genealogies', page, search],
    queryFn: () =>
      listGenealogies({
        page,
        limit: PAGE_SIZE,
        search: search.trim() || undefined,
      }),
  });

  const deleteMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể xóa sổ gia phả.')),
    mutationFn: (id: string) => deleteGenealogy(id),
    onSuccess: () => {
      toast.success('Đã xóa sổ gia phả');
      setDeletingGenealogy(null);
      void queryClient.invalidateQueries({ queryKey: ['genealogies'] });
    },
  });

  const permissions = useCurrentUserStore((s) => s.currentUser?.permissions) ?? [];
  const canCreateGenealogy = hasPermission(permissions, 'genealogies', 'create');

  const resetForm = () => {
    setName('');
    setSurname('');
    setOriginPlace('');
    setDescription('');
  };

  const openEditSheet = (g: GenealogyItem) => {
    setEditingGenealogy(g);
    setName(g.name);
    setSurname(g.surname ?? '');
    setOriginPlace(g.originPlace ?? '');
    setDescription(g.description ?? '');
  };

  const createMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể lập sổ gia phả mới.')),
    mutationFn: () =>
      createGenealogy({
        name: name.trim(),
        surname: surname.trim() || undefined,
        description: description.trim() || undefined,
        originPlace: originPlace.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success('Đã lập sổ gia phả mới thành công');
      setShowCreate(false);
      resetForm();
      void queryClient.invalidateQueries({ queryKey: ['genealogies'] });
    },
  });

  const updateMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể cập nhật sổ gia phả.')),
    mutationFn: () =>
      updateGenealogy(editingGenealogy!.id, {
        name: name.trim(),
        surname: surname.trim() || undefined,
        description: description.trim() || undefined,
        originPlace: originPlace.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success('Đã cập nhật thông tin sổ gia phả');
      setEditingGenealogy(null);
      resetForm();
      void queryClient.invalidateQueries({ queryKey: ['genealogies'] });
    },
  });

  const items = data?.items ?? [];
  const meta = data?.meta;

  const isSheetOpen = showCreate || Boolean(editingGenealogy);
  const isEditing = Boolean(editingGenealogy);
  const isSaving = createMutation.isPending || updateMutation.isPending;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Sổ gia phả các dòng họ"
        icon={<BookOpen className="size-5" />}
        description="Danh sách các gia phả bạn đã tham gia. Chọn một gia phả để mở cây gia phả trực tiếp."
        actions={
          canCreateGenealogy ? (
            <Button
              onClick={() => {
                resetForm();
                setEditingGenealogy(null);
                setShowCreate(true);
              }}
            >
              <Plus className="size-4" />
              Lập sổ gia phả mới
            </Button>
          ) : undefined
        }
      />

      <Card className="py-4">
        <CardContent>
          <form
            className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
            onSubmit={(e) => {
              e.preventDefault();
              setSearch(searchInput.trim());
              setPage(1);
            }}
          >
            <div className="space-y-0.5">
              <label htmlFor="genealogy-search" className="text-foreground text-sm font-medium">
                Tìm kiếm sổ gia phả
              </label>
              <p className="text-muted-foreground text-xs">
                Nhập tên dòng họ, tên sổ hoặc nguyên quán.
              </p>
            </div>
            <SearchInput
              value={searchInput}
              id="genealogy-search"
              clearLabel="Xóa từ khóa"
              onChange={setSearchInput}
              showClear={Boolean(searchInput || search)}
              containerClassName="w-full sm:w-80 md:w-98"
              placeholder="Ví dụ: Họ Nguyễn, Nam Định..."
              onClear={() => {
                setSearchInput('');
                setSearch('');
                setPage(1);
              }}
            />
          </form>
        </CardContent>
      </Card>

      {isLoading ? (
        <Card>
          <CardContent className="text-muted-foreground py-10 text-center text-sm">
            Đang mở danh sách sổ gia phả...
          </CardContent>
        </Card>
      ) : isError ? (
        <ErrorState
          retryLabel="Thử tải lại"
          onRetry={() => void refetch()}
          title="Không thể tải danh sách sổ gia phả"
          description={toFriendlyVietnameseError(error, 'Vui lòng kiểm tra kết nối và thử lại.')}
        />
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            icon={<BookOpen className="size-5" />}
            title={
              search ? 'Không tìm thấy sổ gia phả phù hợp' : 'Chưa có sổ gia phả nào được hiển thị'
            }
            description={
              search
                ? 'Vui lòng thử tìm với tên họ hoặc quê quán khác.'
                : 'Bạn chưa tham gia dòng họ nào hoặc chưa được quản trị viên phê duyệt yêu cầu gia nhập.'
            }
            action={
              !search ? (
                <div className="flex flex-wrap justify-center gap-2">
                  <Button asChild size="sm" variant="outline">
                    <Link href="/memberships">
                      <Users className="size-4" />
                      Tìm & Xin gia nhập dòng họ
                    </Link>
                  </Button>
                  {canCreateGenealogy && (
                    <Button
                      size="sm"
                      onClick={() => {
                        resetForm();
                        setShowCreate(true);
                      }}
                    >
                      <Plus className="size-4" />
                      Lập sổ gia phả mới
                    </Button>
                  )}
                </div>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            {items.map((g) => {
              const isAdminOfGenealogy = g.myMembership?.role === 'ADMIN';
              return (
                <Card
                  key={g.id}
                  role="link"
                  tabIndex={0}
                  onClick={() => router.push(`/genealogies/${g.id}`)}
                  className="border-t-primary focus-visible:ring-ring relative flex h-full cursor-pointer flex-col justify-between border-t-4 transition-shadow hover:shadow-md focus-visible:ring-2 focus-visible:outline-none"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      router.push(`/genealogies/${g.id}`);
                    }
                  }}
                >
                  <CardHeader className="space-y-1.5 pb-3">
                    <div className="flex items-start justify-between gap-2.5">
                      <CardTitle className="hover:text-primary min-w-0 flex-1 text-base leading-snug font-semibold transition-colors">
                        {g.name}
                      </CardTitle>
                      {isAdminOfGenealogy && (
                        <div onClick={(e) => e.stopPropagation()}>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                size="icon"
                                type="button"
                                variant="ghost"
                                className="size-8 shrink-0"
                                aria-label="Thao tác gia phả"
                              >
                                <MoreVertical className="size-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-fit min-w-0">
                              <DropdownMenuItem onSelect={() => openEditSheet(g)}>
                                <Pencil className="size-4" />
                                Sửa
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                variant="destructive"
                                onSelect={() => setDeletingGenealogy(g)}
                              >
                                <Trash2 className="size-4" />
                                Xóa
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      )}
                    </div>

                    {g.surname && (
                      <CardDescription className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                        <span className="text-foreground/85 font-medium">Dòng họ: {g.surname}</span>
                      </CardDescription>
                    )}

                    {g.description && (
                      <p className="text-muted-foreground line-clamp-2 text-xs leading-relaxed">
                        {g.description}
                      </p>
                    )}
                  </CardHeader>

                  <CardContent className="flex flex-col gap-3.5 pt-0">
                    <div className="bg-muted/45 flex flex-wrap items-center justify-evenly gap-2 rounded-lg border px-3 py-2 text-xs">
                      {g.originPlace && (
                        <span className="inline-flex items-center gap-1.5 font-medium">
                          <MapPin className="text-primary size-3.5 shrink-0" />
                          {g.originPlace}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <Users className="text-primary size-3.5 shrink-0" />
                        {g._count?.persons ?? 0} thành viên
                      </span>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {meta && (
            <PaginationBar
              page={page}
              total={meta.total}
              onPageChange={setPage}
              totalPages={meta.totalPages}
            />
          )}
        </>
      )}

      {/* Sheet tạo mới / chỉnh sửa gia phả */}
      <Sheet
        open={isSheetOpen}
        onOpenChange={(open) => {
          if (!open) {
            setShowCreate(false);
            setEditingGenealogy(null);
            resetForm();
          }
        }}
      >
        <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-lg">
          <SheetHeader className="border-b px-5 py-4 pr-10">
            <SheetTitle className="text-base font-semibold">
              {isEditing ? 'Chỉnh sửa sổ gia phả' : 'Lập sổ gia phả mới'}
            </SheetTitle>
            <SheetDescription className="text-xs sm:text-sm">
              {isEditing
                ? 'Cập nhật thông tin cơ bản của dòng họ.'
                : 'Chỉ những tài khoản đã tham gia và được duyệt mới có thể xem cây gia phả.'}
            </SheetDescription>
          </SheetHeader>

          <form
            className="flex min-h-0 flex-1 flex-col"
            onSubmit={(e) => {
              e.preventDefault();
              if (!name.trim()) return;
              if (isEditing) {
                updateMutation.mutate();
              } else {
                createMutation.mutate();
              }
            }}
          >
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
              <FormField required htmlFor="g-name" label="Tên sổ gia phả">
                <Input
                  required
                  id="g-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ví dụ: Gia phả họ Nguyễn (Nam Định)"
                />
              </FormField>

              <FormField label="Họ chính" htmlFor="g-surname">
                <Input
                  id="g-surname"
                  value={surname}
                  placeholder="Ví dụ: Nguyễn"
                  onChange={(e) => setSurname(e.target.value)}
                />
              </FormField>

              <FormField htmlFor="g-origin" label="Nguyên quán / Quê gốc">
                <Input
                  id="g-origin"
                  value={originPlace}
                  placeholder="Ví dụ: Nam Định"
                  onChange={(e) => setOriginPlace(e.target.value)}
                />
              </FormField>

              <FormField htmlFor="g-desc" label="Giới thiệu / Ghi chú dòng họ">
                <Textarea
                  rows={4}
                  id="g-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Mô tả lịch sử, nguồn gốc hoặc lưu ý của dòng họ..."
                />
              </FormField>
            </div>

            <SheetFooter className="border-t px-5 py-3">
              <Button
                type="button"
                variant="outline"
                disabled={isSaving}
                onClick={() => {
                  setShowCreate(false);
                  setEditingGenealogy(null);
                  resetForm();
                }}
              >
                Hủy
              </Button>
              <Button type="submit" disabled={!name.trim() || isSaving}>
                {isSaving ? 'Đang lưu...' : isEditing ? 'Lưu thay đổi' : 'Tạo sổ gia phả'}
              </Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>

      {/* AlertDialog xác nhận xóa gia phả */}
      <AlertDialog
        open={Boolean(deletingGenealogy)}
        onOpenChange={(open) => !open && setDeletingGenealogy(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xác nhận xóa sổ gia phả?</AlertDialogTitle>
            <AlertDialogDescription>
              Sổ gia phả <strong>{deletingGenealogy?.name}</strong> sẽ bị ẩn khỏi danh sách. Bạn có
              chắc chắn muốn tiếp tục?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMutation.isPending}>Hủy</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleteMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => deletingGenealogy && deleteMutation.mutate(deletingGenealogy.id)}
            >
              {deleteMutation.isPending ? 'Đang xóa...' : 'Xóa gia phả'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
