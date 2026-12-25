'use client';

import Link from 'next/link';
import { toast } from 'sonner';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Users, MapPin, GitFork, BookOpen, ArrowRight } from 'lucide-react';

import {
  Sheet,
  SheetTitle,
  SheetFooter,
  SheetHeader,
  SheetContent,
  SheetDescription,
} from '@/components/ui/sheet';
import {
  slugifyVietnamese,
  getMemberRoleLabel,
  getAccessLevelLabel,
  toFriendlyVietnameseError,
  getGenealogyVisibilityLabel,
} from '@/lib/giapha/vn-labels';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { PageHeader } from '@/components/ui/page-header';
import type { GenealogyVisibility } from '@/types/giapha';
import { SearchInput } from '@/components/ui/search-input';
import { createGenealogy, listGenealogies } from '@/services/giapha';
import { EmptyState, ErrorState } from '@/components/ui/state-display';
import { FormField, PaginationBar, SELECT_CLASS_NAME } from '@/components/giapha/giapha-shared';
import { Card, CardTitle, CardHeader, CardContent, CardDescription } from '@/components/ui/card';

const PAGE_SIZE = 12;

export default function GenealogiesPage() {
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [name, setName] = useState('');
  const [search, setSearch] = useState('');
  const [surname, setSurname] = useState('');
  const [customSlug, setCustomSlug] = useState('');
  const [description, setDescription] = useState('');
  const [originPlace, setOriginPlace] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [visibility, setVisibility] = useState<GenealogyVisibility>('PRIVATE');

  const { data, error, isError, refetch, isLoading } = useQuery({
    queryKey: ['genealogies', page, search],
    queryFn: () =>
      listGenealogies({
        page,
        limit: PAGE_SIZE,
        search: search.trim() || undefined,
      }),
  });

  const computedSlug = customSlug.trim() || slugifyVietnamese(name);

  const createMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể lập sổ gia phả mới.')),
    mutationFn: () =>
      createGenealogy({
        visibility,
        name: name.trim(),
        surname: surname.trim() || undefined,
        description: description.trim() || undefined,
        originPlace: originPlace.trim() || undefined,
        slug: computedSlug || `gia-pha-${Date.now()}`,
      }),
    onSuccess: () => {
      toast.success('Đã lập sổ gia phả mới thành công');
      setShowCreate(false);
      setName('');
      setCustomSlug('');
      setSurname('');
      setOriginPlace('');
      setDescription('');
      setVisibility('PRIVATE');
      void queryClient.invalidateQueries({ queryKey: ['genealogies'] });
    },
  });

  const items = data?.items ?? [];
  const meta = data?.meta;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Sổ gia phả các dòng họ"
        icon={<BookOpen className="size-5" />}
        description="Quản lý sổ phả từng dòng họ, chi phái, thành viên và tra cứu phả đồ bên nội. Mỗi dòng họ có sổ gia phả và phân quyền riêng biệt."
        actions={
          <Button onClick={() => setShowCreate(true)}>
            <Plus className="size-4" />
            Lập sổ gia phả mới
          </Button>
        }
      />

      {/* Bộ lọc tìm kiếm rõ ràng */}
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
                Nhập tên dòng họ, tên sổ hoặc nguyên quán rồi nhấn Enter (
                {meta?.total ?? items.length} sổ gia phả).
              </p>
            </div>
            <SearchInput
              value={searchInput}
              id="genealogy-search"
              clearLabel="Xóa từ khóa"
              onChange={setSearchInput}
              showClear={Boolean(searchInput || search)}
              containerClassName="w-full sm:w-80 md:w-96"
              placeholder="Ví dụ: Họ Nguyễn, Đông Ngạc, Nam Định..."
              onClear={() => {
                setSearchInput('');
                setSearch('');
                setPage(1);
              }}
            />
          </form>
        </CardContent>
      </Card>

      {/* Danh sách sổ gia phả */}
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
            action={
              !search ? (
                <Button size="sm" onClick={() => setShowCreate(true)}>
                  <Plus className="size-4" />
                  Lập sổ gia phả đầu tiên
                </Button>
              ) : undefined
            }
            description={
              search
                ? 'Vui lòng thử tìm với tên họ hoặc quê quán khác.'
                : 'Nhấn nút “Lập sổ gia phả mới” để khởi tạo sổ phả đầu tiên của dòng họ, hoặc liên hệ Trưởng ban gia phả để được cấp quyền xem.'
            }
          />
        </Card>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {items.map((g) => {
              const roleBadge = g.isSystemAdmin
                ? 'Quản trị hệ thống'
                : g.memberRole
                  ? getMemberRoleLabel(g.memberRole)
                  : g.accessLevel
                    ? getAccessLevelLabel(g.accessLevel)
                    : null;

              return (
                <Card
                  key={g.id}
                  className="border-t-primary flex flex-col justify-between border-t-4 transition-shadow hover:shadow-md"
                >
                  <CardHeader className="space-y-1.5 pb-3">
                    <div className="flex items-start justify-between gap-2.5">
                      <CardTitle className="text-base leading-snug font-semibold">
                        {g.name}
                      </CardTitle>
                      <Badge variant="secondary" className="shrink-0 text-xs font-medium">
                        {getGenealogyVisibilityLabel(g.visibility)}
                      </Badge>
                    </div>

                    <CardDescription className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                      {g.surname && (
                        <span className="text-foreground/85 font-medium">Dòng họ: {g.surname}</span>
                      )}
                      {g.originPlace && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="size-3.5 shrink-0" />
                          {g.originPlace}
                        </span>
                      )}
                    </CardDescription>

                    {g.description && (
                      <p className="text-muted-foreground line-clamp-2 text-xs leading-relaxed">
                        {g.description}
                      </p>
                    )}
                  </CardHeader>

                  <CardContent className="flex flex-col gap-3.5 pt-0">
                    <div className="bg-muted/45 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs">
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="inline-flex items-center gap-1.5 font-medium">
                          <Users className="text-primary size-3.5" />
                          {g._count?.persons ?? 0} tộc nhân
                        </span>
                        <span className="inline-flex items-center gap-1.5 font-medium">
                          <GitFork className="text-primary size-3.5" />
                          {g._count?.branches ?? 0} chi / nhánh
                        </span>
                      </div>
                      {roleBadge && (
                        <Badge variant="outline" className="text-xs">
                          {roleBadge}
                        </Badge>
                      )}
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <Button asChild size="sm" variant="outline">
                        <Link href={`/genealogies/${g.id}/tree`}>
                          <GitFork className="size-3.5" />
                          Xem cây gia phả
                        </Link>
                      </Button>
                      <Button asChild size="sm">
                        <Link href={`/genealogies/${g.id}`}>
                          Mở sổ chi tiết
                          <ArrowRight className="size-3.5" />
                        </Link>
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {meta && (
            <PaginationBar
              page={meta.page}
              total={meta.total}
              isLoading={isLoading}
              itemLabel="sổ gia phả"
              onPageChange={setPage}
              totalPages={meta.totalPages}
            />
          )}
        </>
      )}

      {/* Ngăn kéo lập sổ gia phả mới */}
      <Sheet open={showCreate} onOpenChange={setShowCreate}>
        <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-xl">
          <SheetHeader className="border-b px-5 py-4 pr-10">
            <SheetTitle className="text-base font-semibold">Lập sổ gia phả mới</SheetTitle>
            <SheetDescription className="text-xs sm:text-sm">
              Mỗi sổ gia phả quản lý độc lập danh sách tộc nhân, các chi nhánh và quyền truy cập của
              dòng họ.
            </SheetDescription>
          </SheetHeader>

          <form
            className="flex min-h-0 flex-1 flex-col"
            onSubmit={(e) => {
              e.preventDefault();
              if (!name.trim()) return;
              createMutation.mutate();
            }}
          >
            <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto px-5 py-4">
              <FormField
                required
                htmlFor="g-name"
                label="Tên sổ gia phả"
                hint="Ví dụ: Gia phả Họ Nguyễn Đông Ngạc"
              >
                <Input
                  required
                  id="g-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nhập tên đầy đủ của sổ gia phả..."
                />
              </FormField>

              <div className="grid gap-3.5 sm:grid-cols-2">
                <FormField
                  label="Họ chính"
                  htmlFor="g-surname"
                  hint="Ví dụ: Nguyễn, Trần, Lê, Đặng"
                >
                  <Input
                    id="g-surname"
                    value={surname}
                    placeholder="Ví dụ: Nguyễn"
                    onChange={(e) => setSurname(e.target.value)}
                  />
                </FormField>

                <FormField
                  htmlFor="g-origin"
                  label="Nguyên quán / Đất phát tích"
                  hint="Làng, xã, huyện, tỉnh quê gốc"
                >
                  <Input
                    id="g-origin"
                    value={originPlace}
                    placeholder="Ví dụ: Làng Đông Ngạc, Hà Nội"
                    onChange={(e) => setOriginPlace(e.target.value)}
                  />
                </FormField>
              </div>

              <div className="grid gap-3.5 sm:grid-cols-2">
                <FormField
                  htmlFor="g-visibility"
                  label="Phạm vi được xem"
                  hint="Khuyên dùng “Nội bộ dòng họ” để bảo mật thông tin người còn sống."
                >
                  <select
                    id="g-visibility"
                    value={visibility}
                    className={SELECT_CLASS_NAME}
                    onChange={(e) => setVisibility(e.target.value as GenealogyVisibility)}
                  >
                    <option value="PRIVATE">Nội bộ dòng họ (Chỉ thành viên được cấp quyền)</option>
                    <option value="UNLISTED">Chỉ người có liên kết dẫn chiếu</option>
                    <option value="PUBLIC">Công khai thông tin cơ bản</option>
                  </select>
                </FormField>

                <FormField
                  htmlFor="g-slug"
                  label="Mã đường dẫn sổ phả"
                  hint="Tự động tạo từ tên sổ phả, không bắt buộc sửa."
                >
                  <Input
                    id="g-slug"
                    value={customSlug}
                    placeholder={computedSlug || 'tu-dong-tao-tu-ten-so-pha'}
                    onChange={(e) => setCustomSlug(slugifyVietnamese(e.target.value))}
                  />
                </FormField>
              </div>

              <FormField
                htmlFor="g-desc"
                label="Lời tựa / Giới thiệu khái quát"
                hint="Ghi tóm tắt nguồn gốc dòng họ, năm lập phả hoặc lời dặn con cháu (tùy chọn)."
              >
                <Textarea
                  rows={3}
                  id="g-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Nhập lời giới thiệu ngắn gọn về dòng họ..."
                />
              </FormField>
            </div>

            <SheetFooter className="flex-row justify-end gap-2 border-t px-5 py-3.5">
              <Button type="button" variant="outline" onClick={() => setShowCreate(false)}>
                Hủy bỏ
              </Button>
              <Button type="submit" disabled={!name.trim() || createMutation.isPending}>
                {createMutation.isPending ? 'Đang lưu sổ phả...' : 'Lưu & Lập sổ gia phả'}
              </Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  );
}
