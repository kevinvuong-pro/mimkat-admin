'use client';

import Link from 'next/link';
import { toast } from 'sonner';
import { useState } from 'react';
import { Plus, User, Users, ArrowRight } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import {
  Sheet,
  SheetTitle,
  SheetFooter,
  SheetHeader,
  SheetContent,
  SheetDescription,
} from '@/components/ui/sheet';
import {
  Table,
  TableRow,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
} from '@/components/ui/table';
import {
  getGenderLabel,
  formatPersonLifespan,
  getVerificationLabel,
  toFriendlyVietnameseError,
} from '@/lib/giapha/vn-labels';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { hasPermission } from '@/lib/auth/permissions';
import { Card, CardContent } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { SearchInput } from '@/components/ui/search-input';
import { listBranches, listPersons, createPerson, listGenealogies } from '@/services/giapha';
import { EmptyState, ErrorState } from '@/components/ui/state-display';
import type { Gender, CalendarType, LivingStatus } from '@/types/giapha';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';
import { FormField, PaginationBar, SELECT_CLASS_NAME } from '@/components/giapha/giapha-shared';

const PAGE_SIZE = 15;

export default function PersonsPage() {
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [fullName, setFullName] = useState('');
  const [hometown, setHometown] = useState('');
  const [birthYear, setBirthYear] = useState('');
  const [deathYear, setDeathYear] = useState('');
  const [birthPlace, setBirthPlace] = useState('');
  const [commonName, setCommonName] = useState('');
  const [occupation, setOccupation] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [courtesyName, setCourtesyName] = useState('');
  const [birthDateText, setBirthDateText] = useState('');
  const [branchId, setBranchId] = useState('');
  const [genealogyId, setGenealogyId] = useState('');
  const [gender, setGender] = useState<Gender>('UNKNOWN');
  const [birthCalendar, setBirthCalendar] = useState<CalendarType>('SOLAR');
  const [livingStatus, setLivingStatus] = useState<LivingStatus>('UNKNOWN');

  const genealogiesQuery = useQuery({
    queryKey: ['genealogies', 'person-create-options'],
    queryFn: () => listGenealogies({ page: 1, limit: 50 }),
  });

  const manageableGenealogies = (genealogiesQuery.data?.items ?? []).filter((g) => {
    const role = (g as { myMembership?: { role?: string } }).myMembership?.role;
    return role === 'GENEALOGY_ADMIN' || role === 'BRANCH_ADMIN';
  });

  const effectiveGenealogyId = genealogyId || manageableGenealogies[0]?.id || '';
  const activeMembership = (
    manageableGenealogies.find((g) => g.id === effectiveGenealogyId) as
      | undefined
      | { myMembership?: { role?: string; branchId?: null | string } }
  )?.myMembership;
  const isBranchAdminOnly = activeMembership?.role === 'BRANCH_ADMIN';
  const effectiveBranchId = isBranchAdminOnly ? (activeMembership?.branchId ?? '') : branchId;

  const branchesQuery = useQuery({
    enabled: Boolean(effectiveGenealogyId) && showCreate,
    queryKey: ['branches', 'person-create-options', effectiveGenealogyId],
    queryFn: () => listBranches(effectiveGenealogyId),
  });

  const { data, error, isError, refetch, isLoading } = useQuery({
    queryKey: ['persons', page, search],
    queryFn: () =>
      listPersons({
        page,
        limit: PAGE_SIZE,
        search: search.trim() || undefined,
      }),
  });

  const createMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể lập hồ sơ cá nhân mới.')),
    mutationFn: () =>
      createPerson({
        gender,
        livingStatus,
        birthCalendar,
        fullName: fullName.trim(),
        branchId: effectiveBranchId || undefined,
        hometown: hometown.trim() || undefined,
        birthPlace: birthPlace.trim() || undefined,
        commonName: commonName.trim() || undefined,
        occupation: occupation.trim() || undefined,
        genealogyId: effectiveGenealogyId || undefined,
        courtesyName: courtesyName.trim() || undefined,
        birthDateText: birthDateText.trim() || undefined,
        birthYear: birthYear ? Number(birthYear) : undefined,
        deathYear: deathYear ? Number(deathYear) : undefined,
      }),
    onSuccess: () => {
      toast.success('Đã lập hồ sơ cá nhân mới');
      setShowCreate(false);
      setFullName('');
      setCommonName('');
      setCourtesyName('');
      setBirthYear('');
      setDeathYear('');
      setBirthDateText('');
      setHometown('');
      setBirthPlace('');
      setOccupation('');
      setBranchId('');
      setGender('UNKNOWN');
      setLivingStatus('UNKNOWN');
      void queryClient.invalidateQueries({ queryKey: ['persons'] });
      void queryClient.invalidateQueries({ queryKey: ['genealogy-persons'] });
    },
  });

  const permissions = useCurrentUserStore((s) => s.currentUser?.permissions) ?? [];
  const canCreatePerson = hasPermission(permissions, 'persons', 'create');

  const items = data?.items ?? [];
  const meta = data?.meta;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Danh mục hồ sơ cá nhân"
        icon={<Users className="size-5" />}
        description="Lưu trữ thông tin tiểu sử của từng người trong dòng tộc (tách biệt với tài khoản đăng nhập). Chỉ bắt buộc Họ và tên; năm sinh, năm mất hoặc quê quán có thể bổ sung dần khi tra cứu được phả cũ."
        actions={
          canCreatePerson ? (
            <Button onClick={() => setShowCreate(true)}>
              <Plus className="size-4" />
              Lập hồ sơ cá nhân mới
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
              <label htmlFor="person-search" className="text-foreground text-sm font-medium">
                Tìm kiếm hồ sơ cá nhân
              </label>
              <p className="text-muted-foreground text-xs">
                Nhập họ tên, tên thường gọi hoặc tên hiệu để tìm kiếm.
              </p>
            </div>
            <SearchInput
              id="person-search"
              value={searchInput}
              clearLabel="Xóa từ khóa"
              onChange={setSearchInput}
              showClear={Boolean(searchInput || search)}
              containerClassName="w-full sm:w-80 md:w-96"
              placeholder="Nhập họ tên cần tìm (ví dụ: Nguyễn Văn An)..."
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
            Đang tải danh mục hồ sơ cá nhân...
          </CardContent>
        </Card>
      ) : isError ? (
        <ErrorState
          retryLabel="Thử tải lại"
          onRetry={() => void refetch()}
          title="Không thể tải danh mục hồ sơ cá nhân"
          description={toFriendlyVietnameseError(error, 'Vui lòng kiểm tra kết nối và thử lại.')}
        />
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Users className="size-5" />}
            title={
              search
                ? 'Không tìm thấy hồ sơ cá nhân phù hợp'
                : 'Chưa có hồ sơ cá nhân nào trong phạm vi của bạn'
            }
            description={
              search
                ? 'Vui lòng kiểm tra lại chính tả họ tên hoặc thử từ khóa ngắn hơn.'
                : 'Nhấn nút “Lập hồ sơ cá nhân mới” để thêm thông tin thành viên đầu tiên.'
            }
            action={
              !search && canCreatePerson ? (
                <Button size="sm" onClick={() => setShowCreate(true)}>
                  <Plus className="size-4" />
                  Lập hồ sơ cá nhân mới
                </Button>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <>
          <Card className="overflow-hidden">
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="px-4">Họ và tên</TableHead>
                    <TableHead className="px-4">Giới tính</TableHead>
                    <TableHead className="px-4">Năm sinh – Năm mất</TableHead>
                    <TableHead className="px-4">Quê quán & Tình trạng</TableHead>
                    <TableHead className="px-4 text-right">Thao tác</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="px-4 whitespace-normal">
                        <Link
                          href={`/persons/${p.id}`}
                          className="text-foreground text-sm font-semibold hover:underline"
                        >
                          {p.fullName}
                        </Link>
                        {(p.commonName || p.courtesyName) && (
                          <div className="text-muted-foreground mt-0.5 text-xs">
                            {[
                              p.commonName ? `Tên gọi: ${p.commonName}` : null,
                              p.courtesyName ? `Tên tự/hiệu: ${p.courtesyName}` : null,
                            ]
                              .filter(Boolean)
                              .join(' • ')}
                          </div>
                        )}
                      </TableCell>

                      <TableCell className="px-4 text-sm">{getGenderLabel(p.gender)}</TableCell>

                      <TableCell className="px-4 text-sm">{formatPersonLifespan(p)}</TableCell>

                      <TableCell className="px-4 whitespace-normal">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {p.hometown && (
                            <Badge className="text-xs" variant="secondary">
                              {p.hometown}
                            </Badge>
                          )}
                          <Badge variant="outline" className="text-xs">
                            {getVerificationLabel(p.verificationStatus)}
                          </Badge>
                        </div>
                      </TableCell>

                      <TableCell className="px-4 text-right">
                        <Button asChild size="sm" variant="outline">
                          <Link href={`/persons/${p.id}`}>
                            <User className="size-3.5" />
                            Xem tiểu sử
                            <ArrowRight className="size-3.5" />
                          </Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {meta && (
            <PaginationBar
              page={meta.page}
              total={meta.total}
              isLoading={isLoading}
              onPageChange={setPage}
              itemLabel="hồ sơ cá nhân"
              totalPages={meta.totalPages}
            />
          )}
        </>
      )}

      {/* Ngăn kéo lập hồ sơ cá nhân mới */}
      <Sheet open={showCreate} onOpenChange={setShowCreate}>
        <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-2xl">
          <SheetHeader className="border-b px-5 py-4 pr-10">
            <SheetTitle className="text-base font-semibold">Lập hồ sơ cá nhân mới</SheetTitle>
            <SheetDescription className="text-xs sm:text-sm">
              Chỉ bắt buộc mục Họ và tên. Các thông tin chưa rõ có thể bỏ trống để con cháu bổ sung
              về sau.
            </SheetDescription>
          </SheetHeader>

          <form
            className="flex min-h-0 flex-1 flex-col"
            onSubmit={(e) => {
              e.preventDefault();
              if (!fullName.trim()) return;
              createMutation.mutate();
            }}
          >
            <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto px-5 py-4">
              <div className="grid gap-3.5 sm:grid-cols-2">
                <FormField required htmlFor="p-genealogy" label="Thuộc sổ gia phả">
                  <select
                    required
                    id="p-genealogy"
                    value={effectiveGenealogyId}
                    className={SELECT_CLASS_NAME}
                    onChange={(e) => {
                      setGenealogyId(e.target.value);
                      setBranchId('');
                    }}
                  >
                    {manageableGenealogies.length === 0 ? (
                      <option value="">Không có sổ gia phả được phép quản lý</option>
                    ) : (
                      manageableGenealogies.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name}
                        </option>
                      ))
                    )}
                  </select>
                </FormField>

                <FormField htmlFor="p-branch" label="Chi / nhánh (tùy chọn)">
                  <select
                    id="p-branch"
                    value={effectiveBranchId}
                    disabled={isBranchAdminOnly}
                    className={SELECT_CLASS_NAME}
                    onChange={(e) => setBranchId(e.target.value)}
                  >
                    {!isBranchAdminOnly && <option value="">Chưa phân chi</option>}
                    {(branchesQuery.data ?? []).map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </FormField>
              </div>

              <div className="grid gap-3.5 sm:grid-cols-3">
                <FormField
                  required
                  label="Họ và tên"
                  htmlFor="p-fullname"
                  className="sm:col-span-2"
                >
                  <Input
                    required
                    id="p-fullname"
                    value={fullName}
                    placeholder="Ví dụ: Nguyễn Văn An"
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </FormField>

                <FormField label="Giới tính" htmlFor="p-gender">
                  <select
                    id="p-gender"
                    value={gender}
                    className={SELECT_CLASS_NAME}
                    onChange={(e) => setGender(e.target.value as Gender)}
                  >
                    <option value="UNKNOWN">Chưa rõ</option>
                    <option value="MALE">Nam</option>
                    <option value="FEMALE">Nữ</option>
                    <option value="OTHER">Khác</option>
                  </select>
                </FormField>
              </div>

              <div className="grid gap-3.5 sm:grid-cols-2">
                <FormField htmlFor="p-common" label="Tên thường gọi ở nhà / ở làng">
                  <Input
                    id="p-common"
                    value={commonName}
                    placeholder="Ví dụ: Ông Cả An"
                    onChange={(e) => setCommonName(e.target.value)}
                  />
                </FormField>
                <FormField htmlFor="p-courtesy" label="Tên tự / Tên hiệu / Tên thụy">
                  <Input
                    id="p-courtesy"
                    value={courtesyName}
                    placeholder="Ví dụ: Tự Phúc Tâm"
                    onChange={(e) => setCourtesyName(e.target.value)}
                  />
                </FormField>
              </div>

              <div className="grid gap-3.5 sm:grid-cols-3">
                <FormField htmlFor="p-living" label="Tình trạng hiện tại">
                  <select
                    id="p-living"
                    value={livingStatus}
                    className={SELECT_CLASS_NAME}
                    onChange={(e) => setLivingStatus(e.target.value as LivingStatus)}
                  >
                    <option value="UNKNOWN">Chưa rõ</option>
                    <option value="ALIVE">Còn sống</option>
                    <option value="DECEASED">Đã mất</option>
                  </select>
                </FormField>

                <FormField htmlFor="p-cal" label="Lịch ghi ngày sinh">
                  <select
                    id="p-cal"
                    value={birthCalendar}
                    className={SELECT_CLASS_NAME}
                    onChange={(e) => setBirthCalendar(e.target.value as CalendarType)}
                  >
                    <option value="SOLAR">Dương lịch</option>
                    <option value="LUNAR">Âm lịch</option>
                  </select>
                </FormField>

                <FormField label="Năm sinh" htmlFor="p-birth-year">
                  <Input
                    type="number"
                    id="p-birth-year"
                    value={birthYear}
                    placeholder="Ví dụ: 1945"
                    onChange={(e) => setBirthYear(e.target.value)}
                  />
                </FormField>
              </div>

              <div className="grid gap-3.5 sm:grid-cols-2">
                <FormField htmlFor="p-birth-text" label="Ghi chú ngày sinh theo phả cũ">
                  <Input
                    id="p-birth-text"
                    value={birthDateText}
                    placeholder="Ví dụ: Khoảng năm Ất Dậu 1945"
                    onChange={(e) => setBirthDateText(e.target.value)}
                  />
                </FormField>

                <FormField htmlFor="p-death-year" label="Năm mất (nếu đã qua đời)">
                  <Input
                    type="number"
                    id="p-death-year"
                    value={deathYear}
                    placeholder="Ví dụ: 2012"
                    onChange={(e) => setDeathYear(e.target.value)}
                  />
                </FormField>
              </div>

              <div className="grid gap-3.5 sm:grid-cols-3">
                <FormField label="Quê quán" htmlFor="p-hometown">
                  <Input
                    id="p-hometown"
                    value={hometown}
                    placeholder="Ví dụ: Nam Trực, Nam Định"
                    onChange={(e) => setHometown(e.target.value)}
                  />
                </FormField>
                <FormField label="Nơi sinh" htmlFor="p-birthplace">
                  <Input
                    id="p-birthplace"
                    value={birthPlace}
                    placeholder="Nơi sinh..."
                    onChange={(e) => setBirthPlace(e.target.value)}
                  />
                </FormField>
                <FormField htmlFor="p-occ" label="Nghề nghiệp / Chức vụ">
                  <Input
                    id="p-occ"
                    value={occupation}
                    placeholder="Ví dụ: Giáo viên, Nho sĩ..."
                    onChange={(e) => setOccupation(e.target.value)}
                  />
                </FormField>
              </div>
            </div>

            <SheetFooter className="flex-row justify-end gap-2 border-t px-5 py-3.5">
              <Button type="button" variant="outline" onClick={() => setShowCreate(false)}>
                Hủy bỏ
              </Button>
              <Button type="submit" disabled={!fullName.trim() || createMutation.isPending}>
                {createMutation.isPending ? 'Đang lưu hồ sơ...' : 'Lưu hồ sơ cá nhân'}
              </Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  );
}
