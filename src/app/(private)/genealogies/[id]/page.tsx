'use client';

import {
  Plus,
  User,
  Edit3,
  Users,
  Trash2,
  GitFork,
  BookOpen,
  Settings,
  RotateCcw,
} from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';
import { useState } from 'react';
import { useParams } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import {
  createBranch,
  deleteBranch,
  getGenealogy,
  updateBranch,
  updateGenealogy,
  listKinshipRuleSets,
  listGenealogyPersons,
  removeGenealogyPerson,
  listGenealogyKinshipRules,
  upsertGenealogyKinshipRule,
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
  toFriendlyVietnameseError,
  getGenealogyVisibilityLabel,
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
import { PageHeader } from '@/components/ui/page-header';
import type { GenealogyVisibility } from '@/types/giapha';
import { SearchInput } from '@/components/ui/search-input';
import { AddMemberSheet } from '@/components/giapha/add-member-sheet';
import { EmptyState, ErrorState } from '@/components/ui/state-display';
import { computeGenealogyUiPermissions } from '@/lib/giapha/tree-helpers';
import { MemberProfileSheet } from '@/components/giapha/member-profile-sheet';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';
import { Card, CardTitle, CardHeader, CardContent, CardDescription } from '@/components/ui/card';

type DetailTab = 'persons' | 'branches' | 'settings';

const KINSHIP_RULE_KEY_LABELS: Record<string, string> = {
  MOTHER: 'Mẹ ruột',
  FATHER: 'Cha ruột',
  PATERNAL_AUNT_SISTER: 'Cô ruột (bên nội)',
  PATERNAL_UNCLE_OLDER: 'Bác trai (anh của cha)',
  PATERNAL_UNCLE_YOUNGER: 'Chú ruột (em trai của cha)',
};

const PERSONS_PER_PAGE = 20;

export default function GenealogyDetailPage() {
  const params = useParams<{ id: string }>();

  const queryClient = useQueryClient();

  // Filter & pagination for Tộc nhân tab
  const [gpPage, setGpPage] = useState(1);
  const [gpSearch, setGpSearch] = useState('');
  // Branch state
  const [branchCode, setBranchCode] = useState('');
  const [branchDesc, setBranchDesc] = useState('');
  const [branchName, setBranchName] = useState('');
  const [callTarget, setCallTarget] = useState('');
  // Custom kinship rule state
  const [ruleKey, setRuleKey] = useState('FATHER');
  const [gpFilterGen, setGpFilterGen] = useState('');
  const [tab, setTab] = useState<DetailTab>('persons');
  const [gpSearchInput, setGpSearchInput] = useState('');
  const [relationLabel, setRelationLabel] = useState('');
  const [gpFilterBranch, setGpFilterBranch] = useState('');
  const [parentBranchId, setParentBranchId] = useState('');
  const [openAddBranch, setOpenAddBranch] = useState(false);
  // Member sheets
  const [openAddMember, setOpenAddMember] = useState(false);
  const [openCustomRule, setOpenCustomRule] = useState(false);
  const [editingBranchId, setEditingBranchId] = useState<null | string>(null);
  const [viewingPersonId, setViewingPersonId] = useState<null | string>(null);

  const permissions = useCurrentUserStore((s) => s.currentUser?.permissions) ?? [];
  const genealogyId = params.id;

  const {
    error,
    data: g,
    isError,
    refetch,
    isLoading,
  } = useQuery({
    enabled: Boolean(genealogyId),
    queryKey: ['genealogy', genealogyId],
    queryFn: () => getGenealogy(genealogyId),
  });

  const { isBranchAdminOnly, canDeleteGenealogy, canUpdateGenealogy, canManageKinshipRules } =
    computeGenealogyUiPermissions(permissions, g?.myMembership?.role);

  // Paginated & filtered persons table
  const { data: gpData, isLoading: loadingGpTable } = useQuery({
    enabled: Boolean(genealogyId && g),
    queryKey: ['genealogy-persons', genealogyId, gpPage, gpSearch, gpFilterBranch, gpFilterGen],
    queryFn: () =>
      listGenealogyPersons(genealogyId, {
        page: gpPage,
        limit: PERSONS_PER_PAGE,
        search: gpSearch.trim() || undefined,
        branchId: gpFilterBranch || undefined,
        generationIndex: gpFilterGen ? Number(gpFilterGen) : undefined,
      }),
  });

  // Full roster for AddMemberSheet dropdowns
  const { data: gpRosterData } = useQuery({
    enabled: Boolean(genealogyId && g && openAddMember),
    queryKey: ['genealogy-persons', genealogyId, 'roster'],
    queryFn: () => listGenealogyPersons(genealogyId, { limit: 100 }),
  });

  const { data: ruleSetsData } = useQuery({
    queryKey: ['kinship-rulesets'],
    enabled: Boolean(canUpdateGenealogy && tab === 'settings'),
    queryFn: () => listKinshipRuleSets(),
  });

  const { data: customRules = [] } = useQuery({
    queryKey: ['genealogy-kinship-rules', genealogyId],
    enabled: Boolean(genealogyId && g && tab === 'settings'),
    queryFn: () => listGenealogyKinshipRules(genealogyId),
  });

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ['genealogy', genealogyId] });
    void queryClient.invalidateQueries({ queryKey: ['genealogy-persons', genealogyId] });
    void queryClient.invalidateQueries({ queryKey: ['tree', genealogyId] });
  };

  const removeGpMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể gỡ tộc nhân khỏi sổ gia phả.')),
    mutationFn: (personId: string) => removeGenealogyPerson(genealogyId, personId),
    onSuccess: () => {
      toast.success('Đã gỡ tộc nhân khỏi sổ gia phả');
      invalidateAll();
    },
  });

  const resetBranchForm = () => {
    setEditingBranchId(null);
    setBranchName('');
    setBranchCode('');
    setBranchDesc('');
    setParentBranchId('');
  };

  const addBranchMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(
        toFriendlyVietnameseError(
          err,
          editingBranchId ? 'Không thể cập nhật chi / nhánh.' : 'Không thể lập chi / nhánh mới.',
        ),
      ),
    mutationFn: () => {
      const payload = {
        name: branchName.trim(),
        code: branchCode.trim() || undefined,
        description: branchDesc.trim() || undefined,
        parentBranchId: parentBranchId || undefined,
      };
      if (editingBranchId) {
        return updateBranch(genealogyId, editingBranchId, payload);
      }
      return createBranch(genealogyId, payload);
    },
    onSuccess: () => {
      toast.success(editingBranchId ? 'Đã cập nhật chi / nhánh' : 'Đã lập chi / nhánh mới');
      setOpenAddBranch(false);
      resetBranchForm();
      invalidateAll();
    },
  });

  const removeBranchMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể xóa chi / nhánh.')),
    mutationFn: (branchId: string) => deleteBranch(genealogyId, branchId),
    onSuccess: () => {
      toast.success('Đã xóa chi / nhánh');
      invalidateAll();
    },
  });

  const updateSettingsMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể lưu cài đặt sổ gia phả.')),
    mutationFn: (payload: { defaultRuleSetId?: string; visibility?: GenealogyVisibility }) =>
      updateGenealogy(genealogyId, payload),
    onSuccess: () => {
      toast.success('Đã lưu cài đặt sổ gia phả');
      invalidateAll();
    },
  });

  const addCustomRuleMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể lưu cách xưng hô riêng.')),
    mutationFn: () =>
      upsertGenealogyKinshipRule(genealogyId, {
        ruleKey,
        callSelf: 'con/cháu',
        callTarget: callTarget.trim(),
        reverseCallTarget: 'con/cháu',
        reverseRelationLabel: 'con/cháu',
        reverseCallSelf: callTarget.trim(),
        relationLabel: relationLabel.trim() || callTarget.trim(),
      }),
    onSuccess: () => {
      toast.success('Đã lưu quy tắc xưng hô riêng của dòng họ');
      setOpenCustomRule(false);
      setCallTarget('');
      setRelationLabel('');
      void queryClient.invalidateQueries({ queryKey: ['genealogy-kinship-rules', genealogyId] });
    },
  });

  if (isLoading) {
    return (
      <Card>
        <CardContent className="text-muted-foreground py-10 text-center text-sm">
          Đang mở sổ gia phả...
        </CardContent>
      </Card>
    );
  }
  if (isError || !g) {
    return (
      <ErrorState
        retryLabel="Thử tải lại"
        onRetry={() => void refetch()}
        title="Không thể mở sổ gia phả này"
        description={toFriendlyVietnameseError(
          error,
          'Không tìm thấy sổ gia phả hoặc bạn chưa được cấp quyền truy cập.',
        )}
      />
    );
  }

  const gpItems = gpData?.items ?? [];
  const gpMeta = gpData?.meta;
  const rosterItems = gpRosterData?.items ?? gpItems;
  const branches = g.branches ?? [];
  const canViewSettingsTab = canUpdateGenealogy || canManageKinshipRules;

  const tabs: Array<{ id: DetailTab; label: string; hidden?: boolean }> = [
    { id: 'persons', label: `Tộc nhân (${g._count?.persons ?? gpItems.length})` },
    { id: 'branches', label: `Chi / Nhánh (${branches.length})` },
    { id: 'settings', hidden: !canViewSettingsTab, label: 'Tộc ước Xưng hô & Cài đặt' },
  ];

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={g.name}
        icon={<BookOpen className="size-5" />}
        description={
          g.description ||
          [
            g.surname ? `Dòng họ: ${g.surname}` : null,
            g.originPlace ? `Nguyên quán: ${g.originPlace}` : null,
            `Phạm vi: ${getGenealogyVisibilityLabel(g.visibility)}`,
            `Quy tắc xưng hô: ${g.defaultRuleSet?.name ?? 'Phổ thông Bắc Bộ'}`,
          ]
            .filter(Boolean)
            .join(' • ')
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <Button asChild>
              <Link href={`/genealogies/${g.id}/tree`}>
                <GitFork className="size-4" />
                Xem cây gia phả
              </Link>
            </Button>
          </div>
        }
      />

      {/* Thanh chọn chuyên mục */}
      <div className="bg-card border-border/80 flex flex-wrap gap-2 rounded-xl border p-1.5">
        {tabs
          .filter((t) => !t.hidden)
          .map((t) => (
            <Button
              size="sm"
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              variant={tab === t.id ? 'default' : 'ghost'}
            >
              {t.label}
            </Button>
          ))}
      </div>

      {/* CHUYÊN MỤC 1: TỘC NHÂN TRONG SỔ PHẢ */}
      {tab === 'persons' && (
        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader className="flex flex-col gap-3 pb-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="text-base">Danh sách tộc nhân & phối ngẫu</CardTitle>
                <CardDescription className="text-xs sm:text-sm">
                  Thêm tộc nhân kèm vị trí (Thủy Tổ, Con cái hoặc Vợ/Chồng) để cây gia phả tự động
                  cập nhật chính xác.
                </CardDescription>
              </div>
              {canUpdateGenealogy && (
                <Button size="sm" onClick={() => setOpenAddMember(true)}>
                  <Plus className="size-4" />
                  Thêm tộc nhân vào sổ phả
                </Button>
              )}
            </CardHeader>
            <CardContent className="grid gap-3 border-t pt-4 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_140px_auto] lg:items-end">
              <FormField htmlFor="gp-search" label="Tìm theo tên">
                <SearchInput
                  id="gp-search"
                  value={gpSearchInput}
                  clearLabel="Xóa từ khóa"
                  onChange={setGpSearchInput}
                  placeholder="Nhập họ tên rồi nhấn Enter..."
                  showClear={Boolean(gpSearchInput || gpSearch)}
                  onClear={() => {
                    setGpSearchInput('');
                    setGpSearch('');
                    setGpPage(1);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      setGpSearch(gpSearchInput.trim());
                      setGpPage(1);
                    }
                  }}
                />
              </FormField>

              <FormField label="Chi / nhánh" htmlFor="gp-branch-filter">
                <select
                  id="gp-branch-filter"
                  value={gpFilterBranch}
                  className={SELECT_CLASS_NAME}
                  onChange={(e) => {
                    setGpFilterBranch(e.target.value);
                    setGpPage(1);
                  }}
                >
                  <option value="">Tất cả các chi</option>
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label="Đời thứ" htmlFor="gp-gen-filter">
                <Input
                  type="number"
                  id="gp-gen-filter"
                  value={gpFilterGen}
                  placeholder="Ví dụ: 1, 2..."
                  onChange={(e) => {
                    setGpFilterGen(e.target.value);
                    setGpPage(1);
                  }}
                />
              </FormField>

              <div className="flex items-end">
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  disabled={!gpSearchInput && !gpSearch && !gpFilterBranch && !gpFilterGen}
                  onClick={() => {
                    setGpSearchInput('');
                    setGpSearch('');
                    setGpFilterBranch('');
                    setGpFilterGen('');
                    setGpPage(1);
                  }}
                >
                  <RotateCcw className="size-4" />
                  Xóa lọc
                </Button>
              </div>
            </CardContent>
          </Card>

          {loadingGpTable ? (
            <Card>
              <CardContent className="text-muted-foreground py-10 text-center text-sm">
                Đang tải danh sách tộc nhân...
              </CardContent>
            </Card>
          ) : gpItems.length === 0 ? (
            <Card>
              <EmptyState
                icon={<Users className="size-5" />}
                title={
                  gpSearch || gpFilterBranch || gpFilterGen
                    ? 'Không tìm thấy tộc nhân khớp bộ lọc'
                    : 'Sổ gia phả chưa có tộc nhân nào'
                }
                description={
                  gpSearch || gpFilterBranch || gpFilterGen
                    ? 'Hãy thử xóa bộ lọc hoặc tìm với từ khóa khác.'
                    : 'Nhấn “Thêm tộc nhân vào sổ phả” để khởi tạo Thủy Tổ hoặc thêm con cháu đầu tiên.'
                }
                action={
                  canUpdateGenealogy && !gpSearch && !gpFilterBranch && !gpFilterGen ? (
                    <Button size="sm" onClick={() => setOpenAddMember(true)}>
                      <Plus className="size-4" />
                      Thêm tộc nhân đầu tiên
                    </Button>
                  ) : undefined
                }
              />
            </Card>
          ) : (
            <>
              <Card className="overflow-hidden">
                <CardContent className="p-0">
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="px-4 text-sm">Họ và tên</TableHead>
                          <TableHead className="px-4 text-sm">Đời & Chi nhánh</TableHead>
                          <TableHead className="px-4 text-sm">Giới tính & Năm sinh</TableHead>
                          <TableHead className="px-4 text-right text-sm">Thao tác</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {gpItems.map((gp) => {
                          const displayName = gp.localName || gp.person.fullName;

                          return (
                            <TableRow key={gp.id}>
                              <TableCell className="px-4 py-3 whitespace-normal">
                                <div className="flex flex-wrap items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setViewingPersonId(gp.personId)}
                                    className="text-left text-sm font-semibold hover:underline"
                                  >
                                    {displayName}
                                  </button>
                                  {gp.isPrimaryAncestor && <Badge>Thủy Tổ gốc</Badge>}
                                  {!gp.isPatrilineal && (
                                    <Badge variant="outline">Dâu / Rể / Ngoại tộc</Badge>
                                  )}
                                </div>
                              </TableCell>

                              <TableCell className="px-4 py-3">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {gp.generationIndex !== null &&
                                  gp.generationIndex !== undefined ? (
                                    <Badge variant="secondary">Đời thứ {gp.generationIndex}</Badge>
                                  ) : (
                                    <span className="text-muted-foreground text-xs">
                                      Chưa ghi đời
                                    </span>
                                  )}
                                  {gp.branch && <Badge variant="outline">{gp.branch.name}</Badge>}
                                  {gp.birthOrderInFamily ? (
                                    <span className="text-muted-foreground text-xs">
                                      • Con {gp.birthOrderInFamily}
                                    </span>
                                  ) : null}
                                </div>
                              </TableCell>

                              <TableCell className="text-muted-foreground px-4 py-3 text-sm">
                                {getGenderLabel(gp.person.gender)} •{' '}
                                {formatPersonLifespan(gp.person)}
                              </TableCell>

                              <TableCell className="px-4 py-3 text-right">
                                <div className="flex flex-wrap justify-end gap-2">
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => setViewingPersonId(gp.personId)}
                                  >
                                    <User className="size-3.5" />
                                    Xem / Sửa
                                  </Button>
                                  {canDeleteGenealogy && (
                                    <ConfirmActionButton
                                      label="Gỡ"
                                      confirmLabel="Đồng ý gỡ"
                                      icon={<Trash2 className="size-3.5" />}
                                      title={`Gỡ "${displayName}" khỏi sổ gia phả?`}
                                      onConfirm={() => removeGpMutation.mutate(gp.personId)}
                                      description="Tộc nhân sẽ được gỡ khỏi danh sách và cây gia phả của sổ này."
                                    />
                                  )}
                                </div>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>

              {gpMeta && (
                <PaginationBar
                  page={gpMeta.page}
                  itemLabel="tộc nhân"
                  total={gpMeta.total}
                  onPageChange={setGpPage}
                  isLoading={loadingGpTable}
                  totalPages={gpMeta.totalPages}
                />
              )}
            </>
          )}
        </div>
      )}

      {/* CHUYÊN MỤC 2: CHI PHÁI */}
      {tab === 'branches' && (
        <div className="flex flex-col gap-4">
          {canDeleteGenealogy && (
            <div className="flex flex-wrap gap-2.5">
              <Button
                size="sm"
                onClick={() => {
                  resetBranchForm();
                  setOpenAddBranch(true);
                }}
              >
                <Plus className="size-4" />
                Lập Chi / nhánh mới
              </Button>
            </div>
          )}

          {branches.length === 0 ? (
            <Card>
              <EmptyState
                icon={<GitFork className="size-5" />}
                title="Sổ gia phả chưa chia chi / nhánh"
                description="Bạn có thể lập Chi Giáp, Chi Ất hoặc Chi Trưởng, Chi Thứ để thuận tiện quản lý từng nhánh con cháu."
              />
            </Card>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {branches.map((b) => (
                <Card
                  key={b.id}
                  className="border-t-primary/70 flex flex-col justify-between border-t-4"
                >
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <CardTitle className="text-base font-bold">{b.name}</CardTitle>
                        {b.code && (
                          <CardDescription className="text-xs">
                            Mã ký hiệu: {b.code}
                          </CardDescription>
                        )}
                      </div>
                      <Badge className="text-xs" variant="secondary">
                        <Users className="mr-1 size-3.5" />
                        {b._count?.persons ?? 0} người
                      </Badge>
                    </div>
                  </CardHeader>

                  <CardContent className="flex flex-col gap-3 pt-0 text-sm">
                    {b.headPerson ? (
                      <div className="text-muted-foreground text-sm">
                        Trưởng chi:{' '}
                        <strong className="text-foreground">{b.headPerson.fullName}</strong>
                      </div>
                    ) : (
                      <p className="text-muted-foreground text-xs">
                        {b.description || 'Chi / nhánh thuộc sổ gia phả dòng họ.'}
                      </p>
                    )}

                    {canDeleteGenealogy && (
                      <div className="flex flex-wrap justify-end gap-2 pt-1">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setEditingBranchId(b.id);
                            setBranchName(b.name);
                            setBranchCode(b.code ?? '');
                            setBranchDesc(b.description ?? '');
                            setParentBranchId(b.parentBranchId ?? '');
                            setOpenAddBranch(true);
                          }}
                        >
                          <Edit3 className="size-3.5" />
                          Sửa
                        </Button>
                        <ConfirmActionButton
                          label="Xóa nhánh"
                          confirmLabel="Đồng ý xóa nhánh"
                          icon={<Trash2 className="size-3.5" />}
                          title={`Xóa "${b.name}" khỏi sổ gia phả?`}
                          onConfirm={() => removeBranchMutation.mutate(b.id)}
                          description="Các tộc nhân thuộc nhánh này vẫn được giữ nguyên trong sổ gia phả, không bị mất hồ sơ."
                        />
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* CHUYÊN MỤC 3: TỘC ƯỚC XƯNG HÔ & CÀI ĐẶT */}
      {tab === 'settings' && canViewSettingsTab && (
        <div className="flex flex-col gap-5">
          {canUpdateGenealogy && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Settings className="text-primary size-5" />
                  Cài đặt hiển thị & Bộ quy tắc xưng hô chuẩn
                </CardTitle>
                <CardDescription className="text-xs sm:text-sm">
                  Thay đổi sẽ được lưu ngay để áp dụng cho toàn bộ thành viên khi tra cứu sổ phả.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-2">
                <FormField
                  htmlFor="setting-vis"
                  label="Phạm vi hiển thị sổ gia phả"
                  hint="Nội bộ dòng họ giúp bảo vệ dữ liệu riêng tư của người còn sống."
                >
                  <select
                    id="setting-vis"
                    defaultValue={g.visibility}
                    className={SELECT_CLASS_NAME}
                    onChange={(e) =>
                      updateSettingsMutation.mutate({
                        visibility: e.target.value as GenealogyVisibility,
                      })
                    }
                  >
                    <option value="PRIVATE">Nội bộ dòng họ (Mặc định bảo mật)</option>
                    <option value="UNLISTED">Chỉ người có liên kết dẫn chiếu</option>
                    <option value="PUBLIC">Công khai thông tin cơ bản</option>
                  </select>
                </FormField>

                <FormField
                  htmlFor="setting-ruleset"
                  label="Bộ quy tắc xưng hô mặc định"
                  hint="Dùng làm chuẩn khi tra cứu vai vế giữa hai người trong họ."
                >
                  <select
                    id="setting-ruleset"
                    className={SELECT_CLASS_NAME}
                    disabled={
                      !(ruleSetsData?.ruleSets ?? []).some((rs) => rs.scope.startsWith('NATIONAL'))
                    }
                    onChange={(e) => {
                      if (!e.target.value) return;
                      updateSettingsMutation.mutate({
                        defaultRuleSetId: e.target.value,
                      });
                    }}
                    value={
                      g.defaultRuleSet?.id ??
                      (ruleSetsData?.ruleSets ?? []).find((rs) => rs.scope.startsWith('NATIONAL'))
                        ?.id ??
                      ''
                    }
                  >
                    {(ruleSetsData?.ruleSets ?? [])
                      .filter((rs) => rs.scope.startsWith('NATIONAL'))
                      .map((rs) => (
                        <option key={rs.id} value={rs.id}>
                          {rs.name}
                        </option>
                      ))}
                  </select>
                </FormField>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="text-base">
                  Cách xưng hô riêng theo truyền thống dòng họ ({customRules.length})
                </CardTitle>
                <CardDescription className="text-xs sm:text-sm">
                  Cho phép tùy chỉnh tiếng gọi truyền thống của quê hương (ví dụ gọi cha là Thầy, mẹ
                  là U, cô là O...).
                </CardDescription>
              </div>
              {canManageKinshipRules && (
                <Button size="sm" variant="outline" onClick={() => setOpenCustomRule(true)}>
                  <Plus className="size-4" />
                  Thêm cách gọi riêng
                </Button>
              )}
            </CardHeader>
            <CardContent className="space-y-2.5 text-sm">
              {customRules.length === 0 ? (
                <p className="text-muted-foreground">
                  Hiện dòng họ đang áp dụng hoàn toàn theo bộ quy tắc chuẩn (
                  {g.defaultRuleSet?.name ?? 'Phổ thông Bắc Bộ'}).
                </p>
              ) : (
                customRules.map((r) => (
                  <div
                    key={r.id}
                    className="bg-muted/35 flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3.5"
                  >
                    <span>
                      <strong>{KINSHIP_RULE_KEY_LABELS[r.ruleKey] ?? r.ruleKey}</strong> → Con cháu
                      gọi là <strong className="text-primary">“{r.callTarget}”</strong> (
                      {r.relationLabel})
                    </span>
                    <Badge variant="secondary">Tộc ước riêng</Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Ngăn kéo thêm tộc nhân mới kèm vị trí trên cây */}
      <AddMemberSheet
        branches={branches}
        open={openAddMember}
        roster={rosterItems}
        genealogyId={genealogyId}
        onOpenChange={setOpenAddMember}
        isBranchAdminOnly={isBranchAdminOnly}
        defaultBranchId={g.myMembership?.branchId}
      />

      {/* Ngăn kéo xem & chỉnh sửa hồ sơ tộc nhân */}
      <MemberProfileSheet
        branches={branches}
        genealogyId={genealogyId}
        personId={viewingPersonId}
        canDelete={canDeleteGenealogy}
        onClose={() => setViewingPersonId(null)}
        onSelectPerson={(pid) => setViewingPersonId(pid)}
      />

      {/* Ngăn kéo lập / chỉnh sửa Chi / nhánh */}
      <Sheet
        open={openAddBranch}
        onOpenChange={(open) => {
          setOpenAddBranch(open);
          if (!open) resetBranchForm();
        }}
      >
        <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
          <SheetHeader className="border-b px-5 py-4 pr-10">
            <SheetTitle className="text-base font-semibold">
              {editingBranchId ? 'Chỉnh sửa Chi / nhánh' : 'Lập Chi / nhánh mới'}
            </SheetTitle>
            <SheetDescription className="text-xs sm:text-sm">
              {editingBranchId
                ? 'Cập nhật tên gọi, mã ký hiệu, mô tả hoặc chi cha trực thuộc.'
                : 'Tạo Chi 1, Chi 2, Chi 3 hoặc phân nhánh con trực thuộc trong sổ gia phả.'}
            </SheetDescription>
          </SheetHeader>
          <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto px-5 py-4">
            <FormField required htmlFor="b-name" label="Tên Chi / nhánh">
              <Input
                id="b-name"
                value={branchName}
                placeholder="Ví dụ: Chi 1"
                onChange={(e) => setBranchName(e.target.value)}
              />
            </FormField>
            <FormField htmlFor="b-code" label="Mã ký hiệu ngắn (tùy chọn)">
              <Input
                id="b-code"
                value={branchCode}
                placeholder="Ví dụ: CHI-1"
                onChange={(e) => setBranchCode(e.target.value)}
              />
            </FormField>
            <FormField htmlFor="b-desc" label="Mô tả (tùy chọn)">
              <Input
                id="b-desc"
                value={branchDesc}
                placeholder="Ghi chú ngắn về chi / nhánh..."
                onChange={(e) => setBranchDesc(e.target.value)}
              />
            </FormField>
            <FormField htmlFor="b-parent" label="Trực thuộc Chi cha (nếu là phân nhánh nhỏ)">
              <select
                id="b-parent"
                value={parentBranchId}
                className={SELECT_CLASS_NAME}
                onChange={(e) => setParentBranchId(e.target.value)}
              >
                <option value="">Chi lớn cấp gốc của dòng họ</option>
                {branches
                  .filter((b) => b.id !== editingBranchId)
                  .map((b) => (
                    <option key={b.id} value={b.id}>
                      Trực thuộc: {b.name}
                    </option>
                  ))}
              </select>
            </FormField>
          </div>
          <SheetFooter className="flex-row justify-end gap-2 border-t px-5 py-3.5">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setOpenAddBranch(false);
                resetBranchForm();
              }}
            >
              Hủy bỏ
            </Button>
            <Button
              type="button"
              onClick={() => addBranchMutation.mutate()}
              disabled={!branchName.trim() || addBranchMutation.isPending}
            >
              {editingBranchId ? 'Lưu thay đổi' : 'Lưu Chi / nhánh'}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      {/* Ngăn kéo thêm quy tắc xưng hô riêng */}
      <Sheet open={openCustomRule} onOpenChange={setOpenCustomRule}>
        <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
          <SheetHeader className="border-b px-5 py-4 pr-10">
            <SheetTitle className="text-base font-semibold">
              Thêm cách gọi riêng của dòng họ
            </SheetTitle>
            <SheetDescription className="text-xs sm:text-sm">
              Khi tra cứu vai vế trong sổ phả này, hệ thống sẽ ưu tiên dùng cách gọi truyền thống do
              dòng họ đặt.
            </SheetDescription>
          </SheetHeader>
          <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto px-5 py-4">
            <FormField required htmlFor="cr-key" label="Vai họ hàng cần tùy chỉnh">
              <select
                id="cr-key"
                value={ruleKey}
                className={SELECT_CLASS_NAME}
                onChange={(e) => setRuleKey(e.target.value)}
              >
                {Object.entries(KINSHIP_RULE_KEY_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField required htmlFor="cr-call" label="Tiếng gọi trong họ">
              <Input
                id="cr-call"
                value={callTarget}
                placeholder="Ví dụ: thầy, u, bá, o..."
                onChange={(e) => setCallTarget(e.target.value)}
              />
            </FormField>
            <FormField htmlFor="cr-label" label="Diễn giải vai quan hệ">
              <Input
                id="cr-label"
                value={relationLabel}
                placeholder="Ví dụ: Thầy (Cha ruột)"
                onChange={(e) => setRelationLabel(e.target.value)}
              />
            </FormField>
          </div>
          <SheetFooter className="flex-row justify-end gap-2 border-t px-5 py-3.5">
            <Button type="button" variant="outline" onClick={() => setOpenCustomRule(false)}>
              Hủy bỏ
            </Button>
            <Button
              type="button"
              onClick={() => addCustomRuleMutation.mutate()}
              disabled={!callTarget.trim() || addCustomRuleMutation.isPending}
            >
              Lưu quy tắc xưng hô
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  );
}
