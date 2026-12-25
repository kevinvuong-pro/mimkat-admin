'use client';

import {
  Plus,
  User,
  Heart,
  Scale,
  Users,
  Shield,
  Trash2,
  GitFork,
  Network,
  BookOpen,
  Settings,
  RotateCcw,
  ClipboardCheck,
} from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';
import { useState } from 'react';
import { useParams } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import type {
  SiblingType,
  MarriageStatus,
  ParentChildType,
  GenealogyMemberRole,
  GenealogyVisibility,
  CrossGenealogyAccessLevel,
} from '@/types/giapha';
import {
  listPersons,
  createBranch,
  deleteBranch,
  getGenealogy,
  createSibling,
  deleteSibling,
  createMarriage,
  deleteMarriage,
  updateGenealogy,
  createParentChild,
  deleteParentChild,
  grantBranchAccess,
  revokeBranchAccess,
  listKinshipRuleSets,
  grantGenealogyAccess,
  listGenealogyMembers,
  listGenealogyPersons,
  createApprovalRequest,
  removeGenealogyMember,
  removeGenealogyPerson,
  revokeGenealogyAccess,
  upsertGenealogyMember,
  upsertGenealogyPerson,
  listGenealogyAccessGrants,
  listGenealogyKinshipRules,
  listGenealogyRelationships,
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
  getMemberRoleLabel,
  getAccessLevelLabel,
  getParentChildLabel,
  getSiblingTypeLabel,
  PARENT_CHILD_LABELS,
  SIBLING_TYPE_LABELS,
  formatPersonLifespan,
  getVerificationLabel,
  getMarriageStatusLabel,
  MARRIAGE_STATUS_LABELS,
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
import { SearchInput } from '@/components/ui/search-input';
import { EmptyState, ErrorState } from '@/components/ui/state-display';
import { Card, CardTitle, CardHeader, CardContent, CardDescription } from '@/components/ui/card';

type DetailTab =
  | 'persons'
  | 'branches'
  | 'settings'
  | 'marriages'
  | 'permissions'
  | 'relationships';

const KINSHIP_RULE_KEY_LABELS: Record<string, string> = {
  MOTHER: 'Mẹ ruột',
  FATHER: 'Cha ruột',
  MATERNAL_AUNT: 'Dì ruột (bên ngoại)',
  MATERNAL_UNCLE: 'Cậu ruột (bên ngoại)',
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
  // Sibling form state
  const [sibAId, setSibAId] = useState('');
  const [sibBId, setSibBId] = useState('');
  const [childId, setChildId] = useState('');
  const [gpSearch, setGpSearch] = useState('');
  // Relationship form state
  const [parentId, setParentId] = useState('');
  const [pcSource, setPcSource] = useState('');
  const [grantNote, setGrantNote] = useState('');
  // Marriage form state
  const [spouseAId, setSpouseAId] = useState('');
  const [spouseBId, setSpouseBId] = useState('');
  const [branchCode, setBranchCode] = useState('');
  // Branch & Branch Admin state
  const [branchName, setBranchName] = useState('');
  const [callTarget, setCallTarget] = useState('');
  const [gpBranchId, setGpBranchId] = useState('');
  const [grantEmail, setGrantEmail] = useState('');
  // Custom kinship rule state
  const [ruleKey, setRuleKey] = useState('FATHER');
  const [openAddPc, setOpenAddPc] = useState(false);
  const [gpFilterGen, setGpFilterGen] = useState('');
  // Member & Cross-genealogy permission state
  const [memberEmail, setMemberEmail] = useState('');
  const [gpBirthOrder, setGpBirthOrder] = useState('');
  const [gpGeneration, setGpGeneration] = useState('');
  const [pcBirthOrder, setPcBirthOrder] = useState('');
  const [pcMarriageId, setPcMarriageId] = useState('');
  const [tab, setTab] = useState<DetailTab>('persons');
  const [gpSearchInput, setGpSearchInput] = useState('');
  const [relationLabel, setRelationLabel] = useState('');
  const [gpFilterBranch, setGpFilterBranch] = useState('');
  const [parentBranchId, setParentBranchId] = useState('');
  const [marriageOrderA, setMarriageOrderA] = useState('1');
  const [marriageOrderB, setMarriageOrderB] = useState('1');
  const [openAddBranch, setOpenAddBranch] = useState(false);
  const [openAddMember, setOpenAddMember] = useState(false);
  // Dialog open states
  const [openAddPerson, setOpenAddPerson] = useState(false);
  const [openAddSibling, setOpenAddSibling] = useState(false);
  const [openCustomRule, setOpenCustomRule] = useState(false);
  const [sibType, setSibType] = useState<SiblingType>('FULL');
  const [branchAdminEmail, setBranchAdminEmail] = useState('');
  const [gpIsPatrilineal, setGpIsPatrilineal] = useState(true);
  // Add person to genealogy state
  const [selectedPersonId, setSelectedPersonId] = useState('');
  const [gpIsPrimaryRoot, setGpIsPrimaryRoot] = useState(false);
  const [openAddMarriage, setOpenAddMarriage] = useState(false);
  const [openGrantAccess, setOpenGrantAccess] = useState(false);
  const [marriageStartYear, setMarriageStartYear] = useState('');
  const [openAssignBranchAdmin, setOpenAssignBranchAdmin] = useState(false);
  const [pcType, setPcType] = useState<ParentChildType>('BIOLOGICAL_FATHER');
  const [memberRole, setMemberRole] = useState<GenealogyMemberRole>('MEMBER');
  const [branchAdminTargetBranchId, setBranchAdminTargetBranchId] = useState('');
  const [grantLevel, setGrantLevel] = useState<CrossGenealogyAccessLevel>('VIEW');
  const [marriageStatus, setMarriageStatus] = useState<MarriageStatus>('CURRENT');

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

  const accessLevel = g?.accessLevel ?? 'NONE';
  const isAdmin = accessLevel === 'ADMIN';
  const isGenealogyEditor = accessLevel === 'ADMIN' || accessLevel === 'EDITOR';
  const editableBranchIds = g?.editableBranchIds ?? [];
  const hasScopedBranchEdit = editableBranchIds.length > 0;
  const canEditSomeScope = isGenealogyEditor || hasScopedBranchEdit;
  const canPropose =
    accessLevel === 'PROPOSE' || accessLevel === 'EDITOR' || accessLevel === 'ADMIN';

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

  // Full roster for relationship/marriage dropdowns
  const { data: gpRosterData } = useQuery({
    queryKey: ['genealogy-persons', genealogyId, 'roster'],
    enabled: Boolean(genealogyId && g && (tab === 'relationships' || tab === 'marriages')),
    queryFn: () => listGenealogyPersons(genealogyId, { limit: 100 }),
  });

  const { data: allPersonsData } = useQuery({
    queryKey: ['persons', 'all-for-genealogy'],
    enabled: Boolean(canEditSomeScope && openAddPerson),
    queryFn: () => listPersons({ limit: 100 }),
  });

  const { data: relData } = useQuery({
    queryKey: ['genealogy-relationships', genealogyId],
    enabled: Boolean(genealogyId && g && (tab === 'relationships' || tab === 'marriages')),
    queryFn: () => listGenealogyRelationships(genealogyId),
  });

  const { data: membersData } = useQuery({
    queryKey: ['genealogy-members', genealogyId],
    enabled: Boolean(genealogyId && g && tab === 'permissions'),
    queryFn: () => listGenealogyMembers(genealogyId),
  });

  const { data: grantsData } = useQuery({
    queryKey: ['genealogy-grants', genealogyId],
    enabled: Boolean(genealogyId && isAdmin && tab === 'permissions'),
    queryFn: () => listGenealogyAccessGrants(genealogyId),
  });

  const { data: ruleSetsData } = useQuery({
    queryKey: ['kinship-rulesets'],
    enabled: Boolean(isAdmin && tab === 'settings'),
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
    void queryClient.invalidateQueries({ queryKey: ['genealogy-relationships', genealogyId] });
    void queryClient.invalidateQueries({ queryKey: ['traditional-tree', genealogyId] });
  };

  const upsertGpMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể lưu tộc nhân vào sổ gia phả.')),
    mutationFn: () =>
      upsertGenealogyPerson(genealogyId, {
        personId: selectedPersonId,
        isPatrilineal: gpIsPatrilineal,
        branchId: gpBranchId || undefined,
        isPrimaryAncestor: gpIsPrimaryRoot,
        generationIndex: gpGeneration ? Number(gpGeneration) : undefined,
        birthOrderInFamily: gpBirthOrder ? Number(gpBirthOrder) : undefined,
      }),
    onSuccess: () => {
      toast.success('Đã ghi nhận cá nhân vào sổ gia phả');
      setOpenAddPerson(false);
      setSelectedPersonId('');
      setGpGeneration('');
      setGpBirthOrder('');
      setGpIsPrimaryRoot(false);
      invalidateAll();
    },
  });

  const removeGpMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể gỡ cá nhân khỏi sổ gia phả.')),
    mutationFn: (personId: string) => removeGenealogyPerson(genealogyId, personId),
    onSuccess: () => {
      toast.success('Đã gỡ cá nhân khỏi sổ gia phả');
      invalidateAll();
    },
  });

  const createPcMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể lưu quan hệ Cha mẹ – Con.')),
    mutationFn: () =>
      createParentChild({
        childId,
        parentId,
        genealogyId,
        relationType: pcType,
        source: pcSource.trim() || undefined,
        marriageId: pcMarriageId || undefined,
        birthOrder: pcBirthOrder ? Number(pcBirthOrder) : undefined,
      }),
    onSuccess: () => {
      toast.success('Đã lưu quan hệ Cha mẹ – Con');
      setOpenAddPc(false);
      setChildId('');
      setPcBirthOrder('');
      setPcSource('');
      invalidateAll();
    },
  });

  const proposePcMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể gửi đề xuất quan hệ Cha mẹ – Con.')),
    mutationFn: () =>
      createApprovalRequest({
        genealogyId,
        actionType: 'CREATE',
        entityType: 'ParentChildRelationship',
        reason: pcSource.trim() || 'Thành viên đề xuất bổ sung quan hệ Cha mẹ – Con',
        proposedData: {
          childId,
          parentId,
          relationType: pcType,
          marriageId: pcMarriageId || null,
          birthOrder: pcBirthOrder ? Number(pcBirthOrder) : null,
        },
      }),
    onSuccess: () => {
      toast.success('Đã gửi đề xuất lên Ban quản trị gia phả để phê duyệt');
      setOpenAddPc(false);
      setChildId('');
      setPcBirthOrder('');
      setPcSource('');
    },
  });

  const deletePcMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể xóa quan hệ này.')),
    mutationFn: (id: string) => deleteParentChild(id),
    onSuccess: () => {
      toast.success('Đã xóa quan hệ Cha mẹ – Con');
      invalidateAll();
    },
  });

  const createSiblingMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể lưu quan hệ Anh chị em.')),
    mutationFn: () =>
      createSibling({
        genealogyId,
        personAId: sibAId,
        personBId: sibBId,
        siblingType: sibType,
      }),
    onSuccess: () => {
      toast.success('Đã lưu quan hệ Anh chị em');
      setOpenAddSibling(false);
      setSibAId('');
      setSibBId('');
      invalidateAll();
    },
  });

  const deleteSiblingMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể xóa quan hệ Anh chị em.')),
    mutationFn: (id: string) => deleteSibling(id),
    onSuccess: () => {
      toast.success('Đã xóa quan hệ Anh chị em');
      invalidateAll();
    },
  });

  const createMarriageMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể lưu thông tin hôn nhân.')),
    mutationFn: () =>
      createMarriage({
        genealogyId,
        personAId: spouseAId,
        personBId: spouseBId,
        status: marriageStatus,
        marriageOrderA: marriageOrderA ? Number(marriageOrderA) : undefined,
        marriageOrderB: marriageOrderB ? Number(marriageOrderB) : undefined,
        startYear: marriageStartYear ? Number(marriageStartYear) : undefined,
      }),
    onSuccess: () => {
      toast.success('Đã lưu thông tin cuộc hôn nhân');
      setOpenAddMarriage(false);
      setSpouseAId('');
      setSpouseBId('');
      setMarriageStartYear('');
      invalidateAll();
    },
  });

  const proposeMarriageMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể gửi đề xuất thông tin hôn nhân.')),
    mutationFn: () =>
      createApprovalRequest({
        genealogyId,
        actionType: 'CREATE',
        entityType: 'Marriage',
        reason: 'Thành viên đề xuất bổ sung thông tin hôn nhân',
        proposedData: {
          personAId: spouseAId,
          personBId: spouseBId,
          status: marriageStatus,
          marriageOrderA: marriageOrderA ? Number(marriageOrderA) : 1,
          marriageOrderB: marriageOrderB ? Number(marriageOrderB) : 1,
          startYear: marriageStartYear ? Number(marriageStartYear) : null,
        },
      }),
    onSuccess: () => {
      toast.success('Đã gửi đề xuất bổ sung hôn nhân lên Ban quản trị');
      setOpenAddMarriage(false);
      setSpouseAId('');
      setSpouseBId('');
    },
  });

  const deleteMarriageMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể xóa cuộc hôn nhân.')),
    mutationFn: (id: string) => deleteMarriage(id),
    onSuccess: () => {
      toast.success('Đã xóa thông tin cuộc hôn nhân');
      invalidateAll();
    },
  });

  const addBranchMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể lập chi / nhánh mới.')),
    mutationFn: () =>
      createBranch(genealogyId, {
        name: branchName.trim(),
        code: branchCode.trim() || undefined,
        parentBranchId: parentBranchId || undefined,
      }),
    onSuccess: () => {
      toast.success('Đã lập chi / nhánh mới');
      setOpenAddBranch(false);
      setBranchName('');
      setBranchCode('');
      setParentBranchId('');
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

  const assignBranchAdminMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể phân công người quản lý chi.')),
    mutationFn: () =>
      grantBranchAccess(genealogyId, branchAdminTargetBranchId, {
        accessLevel: 'EDITOR',
        email: branchAdminEmail.trim(),
      }),
    onSuccess: () => {
      toast.success('Đã phân công người quản lý chi / nhánh');
      setOpenAssignBranchAdmin(false);
      setBranchAdminEmail('');
      invalidateAll();
      void queryClient.invalidateQueries({ queryKey: ['genealogy-members', genealogyId] });
    },
  });

  const revokeBranchAdminMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể thu hồi quyền quản lý chi.')),
    mutationFn: ({ userId, branchId }: { userId: string; branchId: string }) =>
      revokeBranchAccess(genealogyId, branchId, userId),
    onSuccess: () => {
      toast.success('Đã thu hồi quyền quản lý chi');
      invalidateAll();
    },
  });

  const upsertMemberMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể cập nhật thành viên.')),
    mutationFn: () =>
      upsertGenealogyMember(genealogyId, {
        role: memberRole,
        email: memberEmail.trim(),
      }),
    onSuccess: () => {
      toast.success('Đã cập nhật thành viên và vai trò trong dòng họ');
      setOpenAddMember(false);
      setMemberEmail('');
      void queryClient.invalidateQueries({ queryKey: ['genealogy-members', genealogyId] });
      invalidateAll();
    },
  });

  const removeMemberMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể gỡ thành viên khỏi sổ phả.')),
    mutationFn: (userId: string) => removeGenealogyMember(genealogyId, userId),
    onSuccess: () => {
      toast.success('Đã gỡ thành viên khỏi sổ gia phả');
      void queryClient.invalidateQueries({ queryKey: ['genealogy-members', genealogyId] });
    },
  });

  const grantAccessMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể cấp quyền xem liên họ.')),
    mutationFn: () =>
      grantGenealogyAccess(genealogyId, {
        accessLevel: grantLevel,
        email: grantEmail.trim(),
        relationNote: grantNote.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success('Đã cấp quyền truy cập liên dòng họ');
      setOpenGrantAccess(false);
      setGrantEmail('');
      setGrantNote('');
      void queryClient.invalidateQueries({ queryKey: ['genealogy-grants', genealogyId] });
    },
  });

  const revokeAccessMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể thu hồi quyền truy cập.')),
    mutationFn: (userId: string) => revokeGenealogyAccess(genealogyId, userId),
    onSuccess: () => {
      toast.success('Đã thu hồi quyền truy cập liên dòng họ');
      void queryClient.invalidateQueries({ queryKey: ['genealogy-grants', genealogyId] });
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
  const editableBranchesList = isGenealogyEditor
    ? branches
    : branches.filter((b) => editableBranchIds.includes(b.id));
  const marriagesForSelectedParent = (relData?.marriages ?? []).filter(
    (m) => m.personAId === parentId || m.personBId === parentId,
  );

  const userRoleDisplay = g.isSystemAdmin
    ? 'Quản trị hệ thống'
    : g.memberRole
      ? getMemberRoleLabel(g.memberRole)
      : getAccessLevelLabel(accessLevel);

  const tabs: Array<{ id: DetailTab; label: string; hidden?: boolean }> = [
    { id: 'persons', label: `Tộc nhân (${g._count?.persons ?? gpItems.length})` },
    { id: 'relationships', label: 'Quan hệ gia đình' },
    { id: 'marriages', label: `Hôn nhân (${g._count?.marriages ?? 0})` },
    { id: 'branches', label: `Chi / Nhánh (${branches.length})` },
    { id: 'permissions', hidden: accessLevel === 'VIEW', label: 'Thành viên & Phân quyền' },
    { id: 'settings', hidden: accessLevel === 'VIEW', label: 'Tộc ước Xưng hô & Cài đặt' },
  ];

  return (
    <div className="flex flex-col gap-6">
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
            {canPropose && !canEditSomeScope && (
              <Button asChild variant="outline">
                <Link href="/approvals">
                  <ClipboardCheck className="size-4" />
                  Đề xuất của tôi
                </Link>
              </Button>
            )}
            <Button asChild variant="outline">
              <Link href={`/kinship?genealogyId=${g.id}`}>
                <Scale className="size-4" />
                Tra cứu vai vế
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href={`/genealogies/${g.id}/graph`}>
                <Network className="size-4" />
                Sơ đồ quan hệ
              </Link>
            </Button>
            <Button asChild>
              <Link href={`/genealogies/${g.id}/tree`}>
                <GitFork className="size-4" />
                Xem phả đồ bên nội
              </Link>
            </Button>
          </div>
        }
      />

      {/* Bảng tóm tắt thông tin sổ phả */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-t-primary border-t-4">
          <CardHeader className="pb-3">
            <CardDescription className="text-sm">Tộc nhân trong sổ</CardDescription>
            <CardTitle className="text-2xl font-semibold">{g._count?.persons ?? 0} người</CardTitle>
          </CardHeader>
        </Card>
        <Card className="border-t-primary/75 border-t-4">
          <CardHeader className="pb-3">
            <CardDescription className="text-sm">Chi / Nhánh dòng họ</CardDescription>
            <CardTitle className="text-2xl font-semibold">{branches.length} chi</CardTitle>
          </CardHeader>
        </Card>
        <Card className="border-t-primary/55 border-t-4">
          <CardHeader className="pb-3">
            <CardDescription className="text-sm">Cuộc hôn nhân đã ghi</CardDescription>
            <CardTitle className="text-2xl font-semibold">{g._count?.marriages ?? 0}</CardTitle>
          </CardHeader>
        </Card>
        <Card className="border-t-primary/40 border-t-4">
          <CardHeader className="pb-3">
            <CardDescription className="text-sm">Vai trò của bạn trong sổ phả</CardDescription>
            <CardTitle className="pt-0.5 text-base">
              <Badge variant="secondary" className="px-2.5 py-0.5 text-xs font-semibold">
                {userRoleDisplay}
              </Badge>
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Thanh chọn chuyên mục lớn, dễ bấm cho người cao tuổi */}
      <div className="bg-card border-border/80 flex flex-wrap gap-2 rounded-xl border p-2">
        {tabs
          .filter((t) => !t.hidden)
          .map((t) => (
            <Button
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
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="text-base">Danh sách tộc nhân & phối ngẫu trong sổ</CardTitle>
                <CardDescription className="text-sm">
                  Lọc theo họ tên, chi phái hoặc số đời để tìm nhanh từng người trong họ.
                </CardDescription>
              </div>
              {canEditSomeScope && (
                <Button onClick={() => setOpenAddPerson(true)}>
                  <Plus className="size-4" />
                  Đưa cá nhân vào sổ phả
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

              <FormField htmlFor="gp-gen-filter" label="Đời thứ (Thế hệ)">
                <Input
                  type="number"
                  id="gp-gen-filter"
                  value={gpFilterGen}
                  placeholder="Ví dụ: 1, 2, 3..."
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
                  Xóa bộ lọc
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
                title="Chưa có tộc nhân nào khớp điều kiện"
                description="Bạn có thể đưa hồ sơ cá nhân vào sổ gia phả để bắt đầu lập phả đồ."
              />
            </Card>
          ) : (
            <>
              <Card className="overflow-hidden">
                <CardContent className="p-0">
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
                        const canEditRow =
                          isGenealogyEditor ||
                          Boolean(gp.branchId && editableBranchIds.includes(gp.branchId));
                        const displayName = gp.localName || gp.person.fullName;

                        return (
                          <TableRow key={gp.id}>
                            <TableCell className="px-4 py-3.5 whitespace-normal">
                              <div className="flex flex-wrap items-center gap-2">
                                <Link
                                  href={`/persons/${gp.personId}`}
                                  className="text-sm font-semibold hover:underline"
                                >
                                  {displayName}
                                </Link>
                                {gp.isPrimaryAncestor && <Badge>Thủy Tổ gốc</Badge>}
                                {!gp.isPatrilineal && (
                                  <Badge variant="outline">Dâu / Rể / Ngoại tộc</Badge>
                                )}
                              </div>
                            </TableCell>

                            <TableCell className="px-4 py-3.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                {gp.generationIndex !== null && gp.generationIndex !== undefined ? (
                                  <Badge variant="secondary">Đời thứ {gp.generationIndex}</Badge>
                                ) : (
                                  <span className="text-muted-foreground text-sm">
                                    Chưa ghi đời
                                  </span>
                                )}
                                {gp.branch && <Badge variant="outline">{gp.branch.name}</Badge>}
                                {gp.birthOrderInFamily ? (
                                  <span className="text-muted-foreground text-sm">
                                    • Con thứ {gp.birthOrderInFamily}
                                  </span>
                                ) : null}
                              </div>
                            </TableCell>

                            <TableCell className="text-muted-foreground px-4 py-3.5 text-sm">
                              {getGenderLabel(gp.person.gender)} • {formatPersonLifespan(gp.person)}
                            </TableCell>

                            <TableCell className="px-4 py-3.5 text-right">
                              <div className="flex flex-wrap justify-end gap-2">
                                <Button asChild size="sm" variant="outline">
                                  <Link href={`/persons/${gp.personId}`}>
                                    <User className="size-3.5" />
                                    Xem hồ sơ
                                  </Link>
                                </Button>
                                {canEditRow && (
                                  <ConfirmActionButton
                                    label="Gỡ khỏi sổ"
                                    confirmLabel="Đồng ý gỡ"
                                    icon={<Trash2 className="size-3.5" />}
                                    title={`Gỡ "${displayName}" khỏi sổ gia phả?`}
                                    onConfirm={() => removeGpMutation.mutate(gp.personId)}
                                    description="Hồ sơ cá nhân gốc vẫn được giữ an toàn trong hệ thống, chỉ gỡ liên kết khỏi cuốn sổ gia phả này."
                                  />
                                )}
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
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

      {/* CHUYÊN MỤC 2: QUAN HỆ CHA MẸ – CON & ANH CHỊ EM */}
      {tab === 'relationships' && (
        <div className="flex flex-col gap-5">
          {(canEditSomeScope || canPropose) && (
            <div className="flex flex-wrap items-center gap-2.5">
              <Button onClick={() => setOpenAddPc(true)}>
                <Plus className="size-4" />
                {canEditSomeScope
                  ? 'Ghi nhận quan hệ Cha mẹ – Con'
                  : 'Đề xuất bổ sung Cha mẹ – Con'}
              </Button>
              {canEditSomeScope && (
                <Button variant="outline" onClick={() => setOpenAddSibling(true)}>
                  <Plus className="size-4" />
                  Ghi nhận Anh chị em bổ sung
                </Button>
              )}
            </div>
          )}

          <Card className="overflow-hidden">
            <CardHeader>
              <CardTitle className="text-base">
                Quan hệ Cha mẹ – Con ({relData?.parentChildren.length ?? 0})
              </CardTitle>
              <CardDescription className="text-sm">
                Bao gồm cha/mẹ ruột, cha/mẹ nuôi, cha dượng/mẹ kế và gắn rõ cuộc hôn nhân khi một
                người cha có nhiều vợ.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {(relData?.parentChildren ?? []).length === 0 ? (
                <EmptyState
                  icon={<Users className="size-5" />}
                  title="Chưa ghi nhận quan hệ Cha mẹ – Con nào"
                  description="Nhấn nút “Ghi nhận quan hệ Cha mẹ – Con” phía trên để nối các đời trong phả đồ."
                />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="px-4 text-sm">Cha / Mẹ</TableHead>
                      <TableHead className="px-4 text-sm">Người con</TableHead>
                      <TableHead className="px-4 text-sm">Loại quan hệ & Thứ tự</TableHead>
                      <TableHead className="px-4 text-sm">Trạng thái</TableHead>
                      {canEditSomeScope && (
                        <TableHead className="px-4 text-right text-sm">Thao tác</TableHead>
                      )}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(relData?.parentChildren ?? []).map((rel) => (
                      <TableRow key={rel.id}>
                        <TableCell className="px-4 py-3 text-sm font-semibold">
                          <Link className="hover:underline" href={`/persons/${rel.parentId}`}>
                            {rel.parent.fullName}
                          </Link>
                        </TableCell>
                        <TableCell className="px-4 py-3 text-sm font-semibold">
                          <Link className="hover:underline" href={`/persons/${rel.childId}`}>
                            {rel.child.fullName}
                          </Link>
                        </TableCell>
                        <TableCell className="px-4 py-3 text-sm whitespace-normal">
                          <span className="font-medium">
                            {getParentChildLabel(rel.relationType)}
                          </span>
                          {rel.birthOrder ? ` • Con thứ ${rel.birthOrder}` : ''}
                          {rel.source ? (
                            <span className="text-muted-foreground block text-xs">
                              Nguồn: {rel.source}
                            </span>
                          ) : null}
                        </TableCell>
                        <TableCell className="px-4 py-3">
                          <Badge variant="outline" className="text-xs">
                            {getVerificationLabel(rel.status)}
                          </Badge>
                        </TableCell>
                        {canEditSomeScope && (
                          <TableCell className="px-4 py-3 text-right">
                            <ConfirmActionButton
                              label="Xóa"
                              confirmLabel="Đồng ý xóa"
                              icon={<Trash2 className="size-3.5" />}
                              title="Xóa mối quan hệ Cha mẹ – Con này?"
                              onConfirm={() => deletePcMutation.mutate(rel.id)}
                              description={`Xóa liên kết giữa "${rel.parent.fullName}" và "${rel.child.fullName}" khỏi sổ gia phả.`}
                            />
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          {(relData?.siblings.length ?? 0) > 0 && (
            <Card className="overflow-hidden">
              <CardHeader>
                <CardTitle className="text-base">
                  Quan hệ Anh chị em đã ghi nhận trực tiếp ({relData?.siblings.length ?? 0})
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="px-4 text-sm">Anh / Chị / Em</TableHead>
                      <TableHead className="px-4 text-sm">Loại quan hệ</TableHead>
                      {canEditSomeScope && (
                        <TableHead className="px-4 text-right text-sm">Thao tác</TableHead>
                      )}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(relData?.siblings ?? []).map((s) => (
                      <TableRow key={s.id}>
                        <TableCell className="px-4 py-3 text-base font-semibold">
                          {s.personA.fullName} ↔ {s.personB.fullName}
                        </TableCell>
                        <TableCell className="px-4 py-3 text-sm">
                          {getSiblingTypeLabel(s.siblingType)}
                        </TableCell>
                        {canEditSomeScope && (
                          <TableCell className="px-4 py-3 text-right">
                            <ConfirmActionButton
                              label="Xóa"
                              confirmLabel="Đồng ý xóa"
                              title="Xóa quan hệ Anh chị em này?"
                              icon={<Trash2 className="size-3.5" />}
                              onConfirm={() => deleteSiblingMutation.mutate(s.id)}
                              description={`Xóa liên kết anh chị em giữa "${s.personA.fullName}" và "${s.personB.fullName}".`}
                            />
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* CHUYÊN MỤC 3: QUẢN LÝ HÔN NHÂN & ĐA THÊ */}
      {tab === 'marriages' && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-muted-foreground text-sm">
              Hỗ trợ đầy đủ trường hợp một người có nhiều đời vợ hoặc chồng và phân định rõ các con
              sinh ra từ từng cuộc hôn nhân.
            </p>
            {(canEditSomeScope || canPropose) && (
              <Button onClick={() => setOpenAddMarriage(true)}>
                <Heart className="size-4" />
                {canEditSomeScope ? 'Ghi nhận cuộc hôn nhân' : 'Đề xuất thông tin hôn nhân'}
              </Button>
            )}
          </div>

          <Card className="overflow-hidden">
            <CardHeader>
              <CardTitle className="text-base">
                Các cuộc hôn nhân trong sổ ({relData?.marriages.length ?? 0})
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {(relData?.marriages ?? []).length === 0 ? (
                <EmptyState
                  icon={<Heart className="size-5" />}
                  title="Chưa ghi nhận cuộc hôn nhân nào"
                  description="Nhấn nút “Ghi nhận cuộc hôn nhân” để lưu thông tin phối ngẫu và thứ tự đời vợ/chồng."
                />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="px-4 text-sm">Vợ – Chồng</TableHead>
                      <TableHead className="px-4 text-sm">Thứ tự & Tình trạng</TableHead>
                      <TableHead className="px-4 text-sm">Các con thuộc cuộc hôn nhân</TableHead>
                      {canEditSomeScope && (
                        <TableHead className="px-4 text-right text-sm">Thao tác</TableHead>
                      )}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(relData?.marriages ?? []).map((m) => {
                      const uniqueChildren = [
                        ...new Map((m.children ?? []).map((c) => [c.childId, c.child])).values(),
                      ];
                      return (
                        <TableRow key={m.id}>
                          <TableCell className="px-4 py-3.5 whitespace-normal">
                            <div className="flex flex-wrap items-center gap-1.5 text-base font-semibold">
                              <Heart className="text-primary size-4 shrink-0" />
                              <Link className="hover:underline" href={`/persons/${m.personAId}`}>
                                {m.personA.fullName}
                              </Link>
                              <span className="text-muted-foreground">&</span>
                              <Link className="hover:underline" href={`/persons/${m.personBId}`}>
                                {m.personB.fullName}
                              </Link>
                            </div>
                            {m.startYear ? (
                              <span className="text-muted-foreground text-xs">
                                Kết hôn năm {m.startYear}
                              </span>
                            ) : null}
                          </TableCell>
                          <TableCell className="px-4 py-3.5">
                            <div className="flex flex-wrap gap-1.5">
                              {m.marriageOrderA ? (
                                <Badge variant="secondary">
                                  Đời hôn nhân thứ {m.marriageOrderA}
                                </Badge>
                              ) : null}
                              <Badge variant="outline">{getMarriageStatusLabel(m.status)}</Badge>
                            </div>
                          </TableCell>
                          <TableCell className="px-4 py-3.5 text-sm whitespace-normal">
                            {uniqueChildren.length > 0 ? (
                              <span>
                                <strong>{uniqueChildren.length} con:</strong>{' '}
                                {uniqueChildren.map((c) => c.fullName).join(', ')}
                              </span>
                            ) : (
                              <span className="text-muted-foreground">
                                Chưa gắn con riêng cho cuộc hôn nhân này
                              </span>
                            )}
                          </TableCell>
                          {canEditSomeScope && (
                            <TableCell className="px-4 py-3.5 text-right">
                              <ConfirmActionButton
                                label="Xóa"
                                confirmLabel="Đồng ý xóa"
                                icon={<Trash2 className="size-3.5" />}
                                title="Xóa thông tin cuộc hôn nhân này?"
                                onConfirm={() => deleteMarriageMutation.mutate(m.id)}
                                description={`Xóa ghi chép hôn nhân giữa "${m.personA.fullName}" và "${m.personB.fullName}".`}
                              />
                            </TableCell>
                          )}
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* CHUYÊN MỤC 4: CHI PHÁI & TRƯỞNG CHI */}
      {tab === 'branches' && (
        <div className="flex flex-col gap-4">
          {canEditSomeScope && (
            <div className="flex flex-wrap gap-2.5">
              <Button onClick={() => setOpenAddBranch(true)}>
                <Plus className="size-4" />
                Lập Chi / nhánh mới
              </Button>
              {isAdmin && branches.length > 0 && (
                <Button variant="outline" onClick={() => setOpenAssignBranchAdmin(true)}>
                  <Shield className="size-4" />
                  Phân công người quản lý chi
                </Button>
              )}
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
                          <CardDescription className="text-sm">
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
                    {(b.accessGrants?.length ?? 0) > 0 ? (
                      <div className="bg-muted/40 space-y-2 rounded-lg border p-3">
                        <div className="text-foreground font-semibold">Người quản lý chi này:</div>
                        {b.accessGrants!.map((ag) => (
                          <div
                            key={ag.id}
                            className="flex flex-wrap items-center justify-between gap-2"
                          >
                            <span>{ag.user?.fullName || ag.user?.email || ag.userId}</span>
                            {isAdmin && (
                              <ConfirmActionButton
                                label="Thu hồi"
                                confirmLabel="Thu hồi quyền"
                                className="h-8 px-2.5 text-xs"
                                title="Thu hồi quyền quản lý chi?"
                                description={`Thu hồi quyền quản lý "${b.name}" của ${ag.user?.fullName || ag.user?.email || 'tài khoản này'}.`}
                                onConfirm={() =>
                                  revokeBranchAdminMutation.mutate({
                                    branchId: b.id,
                                    userId: ag.userId,
                                  })
                                }
                              />
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-muted-foreground text-sm">
                        Chưa phân công người quản lý riêng cho chi này.
                      </p>
                    )}

                    {isAdmin && (
                      <div className="flex justify-end pt-1">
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

      {/* CHUYÊN MỤC 5: THÀNH VIÊN & PHÂN QUYỀN */}
      {tab === 'permissions' && accessLevel !== 'VIEW' && (
        <div className="flex flex-col gap-5">
          {isAdmin && (
            <div className="flex flex-wrap gap-2.5">
              <Button onClick={() => setOpenAddMember(true)}>
                <Plus className="size-4" />
                Thêm / Cập nhật thành viên dòng họ
              </Button>
              <Button variant="outline" onClick={() => setOpenGrantAccess(true)}>
                <Shield className="size-4" />
                Cấp quyền xem liên họ (Bên ngoại / Thông gia)
              </Button>
            </div>
          )}

          <Card className="overflow-hidden">
            <CardHeader>
              <CardTitle className="text-base">
                Thành viên trong sổ gia phả ({membersData?.length ?? 0})
              </CardTitle>
              <CardDescription className="text-sm">
                Mỗi tài khoản chỉ được thao tác đúng trong phạm vi vai trò mà Ban quản trị dòng họ
                cấp phép.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="px-4 text-sm">Họ tên / Tài khoản</TableHead>
                    <TableHead className="px-4 text-sm">Thư điện tử</TableHead>
                    <TableHead className="px-4 text-sm">Vai trò trong dòng họ</TableHead>
                    {isAdmin && <TableHead className="px-4 text-right text-sm">Thao tác</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(membersData ?? []).map((m) => (
                    <TableRow key={m.id}>
                      <TableCell className="px-4 py-3 text-base font-semibold">
                        {m.user.fullName || m.user.username || m.user.email}
                      </TableCell>
                      <TableCell className="text-muted-foreground px-4 py-3 text-sm">
                        {m.user.email}
                      </TableCell>
                      <TableCell className="px-4 py-3">
                        <Badge variant="secondary">{getMemberRoleLabel(m.role)}</Badge>
                      </TableCell>
                      {isAdmin && (
                        <TableCell className="px-4 py-3 text-right">
                          <ConfirmActionButton
                            label="Gỡ thành viên"
                            confirmLabel="Đồng ý gỡ"
                            icon={<Trash2 className="size-3.5" />}
                            title="Gỡ quyền thành viên khỏi sổ gia phả?"
                            onConfirm={() => removeMemberMutation.mutate(m.userId)}
                            description={`Tài khoản "${m.user.fullName || m.user.email}" sẽ không còn trong danh sách thành viên của sổ phả này.`}
                          />
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {isAdmin && (grantsData?.length ?? 0) > 0 && (
            <Card className="overflow-hidden">
              <CardHeader>
                <CardTitle className="text-base">
                  Quyền xem liên họ đã cấp cho con cháu bên ngoại / thông gia
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="px-4 text-sm">Người được cấp</TableHead>
                      <TableHead className="px-4 text-sm">Ghi chú mối liên hệ</TableHead>
                      <TableHead className="px-4 text-sm">Mức quyền</TableHead>
                      <TableHead className="px-4 text-right text-sm">Thao tác</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(grantsData ?? []).map((gr) => (
                      <TableRow key={gr.id}>
                        <TableCell className="px-4 py-3 text-base font-semibold">
                          {gr.user.fullName || gr.user.email}
                        </TableCell>
                        <TableCell className="text-muted-foreground px-4 py-3 text-sm whitespace-normal">
                          {gr.relationNote || gr.user.email}
                        </TableCell>
                        <TableCell className="px-4 py-3">
                          <Badge variant="outline">{getAccessLevelLabel(gr.accessLevel)}</Badge>
                        </TableCell>
                        <TableCell className="px-4 py-3 text-right">
                          <ConfirmActionButton
                            label="Thu hồi quyền"
                            confirmLabel="Đồng ý thu hồi"
                            title="Thu hồi quyền xem liên họ?"
                            icon={<Trash2 className="size-3.5" />}
                            onConfirm={() => revokeAccessMutation.mutate(gr.userId)}
                            description={`Thu hồi quyền truy cập của "${gr.user.fullName || gr.user.email}" đối với sổ gia phả này.`}
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* CHUYÊN MỤC 6: TỘC ƯỚC XƯNG HÔ & CÀI ĐẶT */}
      {tab === 'settings' && accessLevel !== 'VIEW' && (
        <div className="flex flex-col gap-5">
          {isAdmin && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Settings className="text-primary size-5" />
                  Cài đặt hiển thị & Bộ quy tắc xưng hô chuẩn
                </CardTitle>
                <CardDescription className="text-sm">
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
                    defaultValue={g.defaultRuleSet?.id ?? ''}
                    onChange={(e) =>
                      updateSettingsMutation.mutate({
                        defaultRuleSetId: e.target.value || undefined,
                      })
                    }
                  >
                    <option value="">Phổ thông Bắc Bộ (Mặc định)</option>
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
                <CardDescription className="text-sm">
                  Cho phép tùy chỉnh tiếng gọi truyền thống của quê hương (ví dụ gọi cha là Thầy, mẹ
                  là U, cô là O...).
                </CardDescription>
              </div>
              {isAdmin && (
                <Button variant="outline" onClick={() => setOpenCustomRule(true)}>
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

      {/* ================= CÁC NGĂN KÉO NHẬP LIỆU RÕ RÀNG ================= */}

      {/* 1. Đưa cá nhân vào sổ gia phả */}
      <Sheet open={openAddPerson} onOpenChange={setOpenAddPerson}>
        <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-lg">
          <SheetHeader className="border-b px-5 py-4 pr-10">
            <SheetTitle className="text-base font-semibold">
              Đưa hồ sơ cá nhân vào sổ gia phả
            </SheetTitle>
            <SheetDescription className="text-xs sm:text-sm">
              Chọn cá nhân đã có hồ sơ để ghi danh vào cuốn sổ gia phả này cùng số đời và chi phái.
            </SheetDescription>
          </SheetHeader>
          <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto px-5 py-4">
            <FormField required htmlFor="add-gp-person" label="Chọn hồ sơ cá nhân">
              <select
                id="add-gp-person"
                value={selectedPersonId}
                className={SELECT_CLASS_NAME}
                onChange={(e) => setSelectedPersonId(e.target.value)}
              >
                <option value="">-- Chọn cá nhân --</option>
                {(allPersonsData?.items ?? []).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.fullName} {p.birthYear ? `(Sinh ${p.birthYear})` : ''}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField
              htmlFor="add-gp-branch"
              label="Thuộc Chi / nhánh"
              required={!isGenealogyEditor}
            >
              <select
                id="add-gp-branch"
                value={gpBranchId}
                className={SELECT_CLASS_NAME}
                onChange={(e) => setGpBranchId(e.target.value)}
              >
                <option value="">
                  {isGenealogyEditor ? 'Chưa phân vào chi cụ thể' : '-- Chọn chi được giao --'}
                </option>
                {editableBranchesList.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </FormField>

            <div className="grid gap-3.5 sm:grid-cols-2">
              <FormField htmlFor="add-gp-gen" label="Đời thứ (Thế hệ)" hint="Ví dụ: Thủy Tổ là 1">
                <Input
                  type="number"
                  id="add-gp-gen"
                  value={gpGeneration}
                  placeholder="Ví dụ: 5"
                  onChange={(e) => setGpGeneration(e.target.value)}
                />
              </FormField>

              <FormField
                label="Con thứ mấy"
                htmlFor="add-gp-order"
                hint="Thứ tự sinh trong gia đình"
              >
                <Input
                  type="number"
                  id="add-gp-order"
                  value={gpBirthOrder}
                  placeholder="Ví dụ: 1, 2..."
                  onChange={(e) => setGpBirthOrder(e.target.value)}
                />
              </FormField>
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 text-sm">
              <input
                type="checkbox"
                checked={gpIsPatrilineal}
                className="accent-primary size-4"
                onChange={(e) => setGpIsPatrilineal(e.target.checked)}
              />
              Thuộc huyết thống bên nội của dòng họ (Bỏ chọn nếu là Dâu / Rể)
            </label>

            {isGenealogyEditor && (
              <label className="flex cursor-pointer items-center gap-2.5 text-sm">
                <input
                  type="checkbox"
                  checked={gpIsPrimaryRoot}
                  className="accent-primary size-4"
                  onChange={(e) => setGpIsPrimaryRoot(e.target.checked)}
                />
                Đặt làm Cụ Thủy Tổ gốc mặc định trên phả đồ
              </label>
            )}
          </div>
          <SheetFooter className="flex-row justify-end gap-2 border-t px-5 py-3.5">
            <Button type="button" variant="outline" onClick={() => setOpenAddPerson(false)}>
              Hủy bỏ
            </Button>
            <Button
              type="button"
              onClick={() => upsertGpMutation.mutate()}
              disabled={
                !selectedPersonId ||
                (!isGenealogyEditor && !gpBranchId) ||
                upsertGpMutation.isPending
              }
            >
              {upsertGpMutation.isPending ? 'Đang lưu...' : 'Lưu vào sổ gia phả'}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      {/* 2. Ghi nhận quan hệ Cha mẹ – Con */}
      <Sheet open={openAddPc} onOpenChange={setOpenAddPc}>
        <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-lg">
          <SheetHeader className="border-b px-5 py-4 pr-10">
            <SheetTitle className="text-base font-semibold">
              {canEditSomeScope
                ? 'Ghi nhận quan hệ Cha mẹ – Con'
                : 'Đề xuất bổ sung quan hệ Cha mẹ – Con'}
            </SheetTitle>
            <SheetDescription className="text-xs sm:text-sm">
              Nếu người cha có nhiều vợ, hãy chọn rõ cuộc hôn nhân để phả đồ xếp người con đúng về
              người mẹ tương ứng.
            </SheetDescription>
          </SheetHeader>
          <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto px-5 py-4">
            <FormField required htmlFor="pc-parent" label="Chọn Cha hoặc Mẹ">
              <select
                id="pc-parent"
                value={parentId}
                className={SELECT_CLASS_NAME}
                onChange={(e) => {
                  setParentId(e.target.value);
                  setPcMarriageId('');
                }}
              >
                <option value="">-- Chọn Cha / Mẹ --</option>
                {rosterItems.map((gp) => (
                  <option key={gp.personId} value={gp.personId}>
                    {gp.localName || gp.person.fullName}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField required htmlFor="pc-child" label="Chọn Người con">
              <select
                id="pc-child"
                value={childId}
                className={SELECT_CLASS_NAME}
                onChange={(e) => setChildId(e.target.value)}
              >
                <option value="">-- Chọn Người con --</option>
                {rosterItems.map((gp) => (
                  <option key={gp.personId} value={gp.personId}>
                    {gp.localName || gp.person.fullName}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField required htmlFor="pc-type" label="Loại quan hệ">
              <select
                id="pc-type"
                value={pcType}
                className={SELECT_CLASS_NAME}
                onChange={(e) => setPcType(e.target.value as ParentChildType)}
              >
                {Object.entries(PARENT_CHILD_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField htmlFor="pc-marriage" label="Sinh ra từ cuộc hôn nhân (Khuyên chọn nếu có)">
              <select
                id="pc-marriage"
                value={pcMarriageId}
                className={SELECT_CLASS_NAME}
                onChange={(e) => setPcMarriageId(e.target.value)}
              >
                <option value="">-- Chưa chọn / Không áp dụng --</option>
                {marriagesForSelectedParent.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.personA.fullName} & {m.personB.fullName}
                    {m.marriageOrderA ? ` (Đời hôn nhân thứ ${m.marriageOrderA})` : ''}
                  </option>
                ))}
              </select>
            </FormField>

            <div className="grid gap-3.5 sm:grid-cols-2">
              <FormField htmlFor="pc-order" label="Thứ tự sinh (1, 2, 3...)">
                <Input
                  id="pc-order"
                  type="number"
                  value={pcBirthOrder}
                  placeholder="Ví dụ: 1"
                  onChange={(e) => setPcBirthOrder(e.target.value)}
                />
              </FormField>
              <FormField htmlFor="pc-source" label="Nguồn tư liệu / Ghi chú">
                <Input
                  id="pc-source"
                  value={pcSource}
                  placeholder="Ví dụ: Phả cũ năm 1960"
                  onChange={(e) => setPcSource(e.target.value)}
                />
              </FormField>
            </div>
          </div>
          <SheetFooter className="flex-row justify-end gap-2 border-t px-5 py-3.5">
            <Button type="button" variant="outline" onClick={() => setOpenAddPc(false)}>
              Hủy bỏ
            </Button>
            {canEditSomeScope ? (
              <Button
                type="button"
                onClick={() => createPcMutation.mutate()}
                disabled={!parentId || !childId || createPcMutation.isPending}
              >
                {createPcMutation.isPending ? 'Đang lưu...' : 'Lưu quan hệ'}
              </Button>
            ) : (
              <Button
                type="button"
                onClick={() => proposePcMutation.mutate()}
                disabled={!parentId || !childId || proposePcMutation.isPending}
              >
                {proposePcMutation.isPending ? 'Đang gửi...' : 'Gửi đề xuất phê duyệt'}
              </Button>
            )}
          </SheetFooter>
        </SheetContent>
      </Sheet>

      {/* 3. Ghi nhận Anh chị em bổ sung */}
      <Sheet open={openAddSibling} onOpenChange={setOpenAddSibling}>
        <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-lg">
          <SheetHeader className="border-b px-5 py-4 pr-10">
            <SheetTitle className="text-base font-semibold">
              Ghi nhận quan hệ Anh chị em trực tiếp
            </SheetTitle>
            <SheetDescription className="text-xs sm:text-sm">
              Chỉ cần dùng khi phả cũ chưa tìm được hồ sơ cha mẹ nhưng biết chắc hai người là anh
              chị em.
            </SheetDescription>
          </SheetHeader>
          <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto px-5 py-4">
            <FormField required htmlFor="sib-a" label="Người thứ nhất">
              <select
                id="sib-a"
                value={sibAId}
                className={SELECT_CLASS_NAME}
                onChange={(e) => setSibAId(e.target.value)}
              >
                <option value="">-- Chọn cá nhân --</option>
                {rosterItems.map((gp) => (
                  <option key={gp.personId} value={gp.personId}>
                    {gp.localName || gp.person.fullName}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField required htmlFor="sib-b" label="Người thứ hai">
              <select
                id="sib-b"
                value={sibBId}
                className={SELECT_CLASS_NAME}
                onChange={(e) => setSibBId(e.target.value)}
              >
                <option value="">-- Chọn cá nhân --</option>
                {rosterItems.map((gp) => (
                  <option key={gp.personId} value={gp.personId}>
                    {gp.localName || gp.person.fullName}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField required htmlFor="sib-type" label="Loại quan hệ anh chị em">
              <select
                id="sib-type"
                value={sibType}
                className={SELECT_CLASS_NAME}
                onChange={(e) => setSibType(e.target.value as SiblingType)}
              >
                {Object.entries(SIBLING_TYPE_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </FormField>
          </div>
          <SheetFooter className="flex-row justify-end gap-2 border-t px-5 py-3.5">
            <Button type="button" variant="outline" onClick={() => setOpenAddSibling(false)}>
              Hủy bỏ
            </Button>
            <Button
              type="button"
              onClick={() => createSiblingMutation.mutate()}
              disabled={!sibAId || !sibBId || createSiblingMutation.isPending}
            >
              Lưu quan hệ Anh chị em
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      {/* 4. Ghi nhận cuộc hôn nhân */}
      <Sheet open={openAddMarriage} onOpenChange={setOpenAddMarriage}>
        <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-lg">
          <SheetHeader className="border-b px-5 py-4 pr-10">
            <SheetTitle className="text-base font-semibold">
              {canEditSomeScope ? 'Ghi nhận cuộc hôn nhân' : 'Đề xuất bổ sung thông tin hôn nhân'}
            </SheetTitle>
            <SheetDescription className="text-xs sm:text-sm">
              Ghi rõ thứ tự đời vợ / chồng (1, 2, 3...) nếu một người có nhiều cuộc hôn nhân.
            </SheetDescription>
          </SheetHeader>
          <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto px-5 py-4">
            <FormField required htmlFor="m-a" label="Người thứ nhất (Chồng hoặc Vợ)">
              <select
                id="m-a"
                value={spouseAId}
                className={SELECT_CLASS_NAME}
                onChange={(e) => setSpouseAId(e.target.value)}
              >
                <option value="">-- Chọn người thứ nhất --</option>
                {rosterItems.map((gp) => (
                  <option key={gp.personId} value={gp.personId}>
                    {gp.localName || gp.person.fullName}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField required htmlFor="m-b" label="Người thứ hai (Vợ hoặc Chồng)">
              <select
                id="m-b"
                value={spouseBId}
                className={SELECT_CLASS_NAME}
                onChange={(e) => setSpouseBId(e.target.value)}
              >
                <option value="">-- Chọn người thứ hai --</option>
                {rosterItems.map((gp) => (
                  <option key={gp.personId} value={gp.personId}>
                    {gp.localName || gp.person.fullName}
                  </option>
                ))}
              </select>
            </FormField>

            <div className="grid gap-3.5 sm:grid-cols-2">
              <FormField htmlFor="m-status" label="Tình trạng hôn nhân">
                <select
                  id="m-status"
                  value={marriageStatus}
                  className={SELECT_CLASS_NAME}
                  onChange={(e) => setMarriageStatus(e.target.value as MarriageStatus)}
                >
                  {Object.entries(MARRIAGE_STATUS_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </FormField>
              <FormField htmlFor="m-year" label="Năm kết hôn (nếu biết)">
                <Input
                  id="m-year"
                  type="number"
                  placeholder="Ví dụ: 1975"
                  value={marriageStartYear}
                  onChange={(e) => setMarriageStartYear(e.target.value)}
                />
              </FormField>
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2">
              <FormField htmlFor="m-order-a" label="Đời hôn nhân thứ mấy (Người 1)">
                <Input
                  type="number"
                  id="m-order-a"
                  value={marriageOrderA}
                  onChange={(e) => setMarriageOrderA(e.target.value)}
                />
              </FormField>
              <FormField htmlFor="m-order-b" label="Đời hôn nhân thứ mấy (Người 2)">
                <Input
                  type="number"
                  id="m-order-b"
                  value={marriageOrderB}
                  onChange={(e) => setMarriageOrderB(e.target.value)}
                />
              </FormField>
            </div>
          </div>
          <SheetFooter className="flex-row justify-end gap-2 border-t px-5 py-3.5">
            <Button type="button" variant="outline" onClick={() => setOpenAddMarriage(false)}>
              Hủy bỏ
            </Button>
            {canEditSomeScope ? (
              <Button
                type="button"
                onClick={() => createMarriageMutation.mutate()}
                disabled={!spouseAId || !spouseBId || createMarriageMutation.isPending}
              >
                Lưu cuộc hôn nhân
              </Button>
            ) : (
              <Button
                type="button"
                onClick={() => proposeMarriageMutation.mutate()}
                disabled={!spouseAId || !spouseBId || proposeMarriageMutation.isPending}
              >
                Gửi đề xuất phê duyệt
              </Button>
            )}
          </SheetFooter>
        </SheetContent>
      </Sheet>

      {/* 5. Lập Chi / nhánh mới */}
      <Sheet open={openAddBranch} onOpenChange={setOpenAddBranch}>
        <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
          <SheetHeader className="border-b px-5 py-4 pr-10">
            <SheetTitle className="text-base font-semibold">Lập Chi / nhánh mới</SheetTitle>
            <SheetDescription className="text-xs sm:text-sm">
              {isAdmin
                ? 'Tạo Chi Trưởng, Chi Thứ hoặc phân nhánh con trực thuộc.'
                : 'Tạo phân nhánh con trực thuộc chi bạn được giao quản lý.'}
            </SheetDescription>
          </SheetHeader>
          <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto px-5 py-4">
            <FormField required htmlFor="b-name" label="Tên Chi / nhánh">
              <Input
                id="b-name"
                value={branchName}
                placeholder="Ví dụ: Chi Trưởng (Chi Giáp)"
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
            <FormField
              htmlFor="b-parent"
              required={!isAdmin}
              label="Trực thuộc Chi cha (nếu là phân nhánh nhỏ)"
            >
              <select
                id="b-parent"
                value={parentBranchId}
                className={SELECT_CLASS_NAME}
                onChange={(e) => setParentBranchId(e.target.value)}
              >
                {isAdmin && <option value="">Chi lớn cấp gốc của dòng họ</option>}
                {!isAdmin && <option value="">-- Chọn chi cha được giao --</option>}
                {editableBranchesList.map((b) => (
                  <option key={b.id} value={b.id}>
                    Trực thuộc: {b.name}
                  </option>
                ))}
              </select>
            </FormField>
          </div>
          <SheetFooter className="flex-row justify-end gap-2 border-t px-5 py-3.5">
            <Button type="button" variant="outline" onClick={() => setOpenAddBranch(false)}>
              Hủy bỏ
            </Button>
            <Button
              type="button"
              onClick={() => addBranchMutation.mutate()}
              disabled={
                !branchName.trim() || (!isAdmin && !parentBranchId) || addBranchMutation.isPending
              }
            >
              Lưu Chi / nhánh
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      {/* 6. Phân công người quản lý chi */}
      <Sheet open={openAssignBranchAdmin} onOpenChange={setOpenAssignBranchAdmin}>
        <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
          <SheetHeader className="border-b px-5 py-4 pr-10">
            <SheetTitle className="text-base font-semibold">Phân công người quản lý chi</SheetTitle>
            <SheetDescription className="text-xs sm:text-sm">
              Người được giao chỉ được cập nhật dữ liệu trong phạm vi chi này (không thể tự ý sửa
              chi khác).
            </SheetDescription>
          </SheetHeader>
          <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto px-5 py-4">
            <FormField required htmlFor="ba-branch" label="Chọn Chi / nhánh">
              <select
                id="ba-branch"
                className={SELECT_CLASS_NAME}
                value={branchAdminTargetBranchId}
                onChange={(e) => setBranchAdminTargetBranchId(e.target.value)}
              >
                <option value="">-- Chọn chi / nhánh --</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField required htmlFor="ba-email" label="Thư điện tử (Email) người được giao">
              <Input
                type="email"
                id="ba-email"
                value={branchAdminEmail}
                placeholder="nhap-email@vidu.vn"
                onChange={(e) => setBranchAdminEmail(e.target.value)}
              />
            </FormField>
          </div>
          <SheetFooter className="flex-row justify-end gap-2 border-t px-5 py-3.5">
            <Button type="button" variant="outline" onClick={() => setOpenAssignBranchAdmin(false)}>
              Hủy bỏ
            </Button>
            <Button
              type="button"
              onClick={() => assignBranchAdminMutation.mutate()}
              disabled={
                !branchAdminTargetBranchId ||
                !branchAdminEmail.trim() ||
                assignBranchAdminMutation.isPending
              }
            >
              Giao quyền quản lý chi
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      {/* 7. Thêm / cập nhật thành viên dòng họ */}
      <Sheet open={openAddMember} onOpenChange={setOpenAddMember}>
        <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
          <SheetHeader className="border-b px-5 py-4 pr-10">
            <SheetTitle className="text-base font-semibold">
              Cấp vai trò thành viên dòng họ
            </SheetTitle>
            <SheetDescription className="text-xs sm:text-sm">
              Nhập thư điện tử tài khoản và chọn vai trò phù hợp trong sổ gia phả.
            </SheetDescription>
          </SheetHeader>
          <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto px-5 py-4">
            <FormField required htmlFor="mem-email" label="Thư điện tử (Email) tài khoản">
              <Input
                type="email"
                id="mem-email"
                value={memberEmail}
                placeholder="nhap-email@vidu.vn"
                onChange={(e) => setMemberEmail(e.target.value)}
              />
            </FormField>
            <FormField required htmlFor="mem-role" label="Vai trò trong dòng họ">
              <select
                id="mem-role"
                value={memberRole}
                className={SELECT_CLASS_NAME}
                onChange={(e) => setMemberRole(e.target.value as GenealogyMemberRole)}
              >
                <option value="GENEALOGY_ADMIN">
                  Trưởng ban gia phả (Toàn quyền quản lý sổ phả này)
                </option>
                <option value="BRANCH_ADMIN">Trưởng chi / Quản lý chi được phân công</option>
                <option value="MEMBER">Thành viên dòng họ (Xem sổ phả & gửi đề xuất)</option>
                <option value="GUEST">Khách xem công khai (Chỉ xem thông tin công khai)</option>
              </select>
            </FormField>
          </div>
          <SheetFooter className="flex-row justify-end gap-2 border-t px-5 py-3.5">
            <Button type="button" variant="outline" onClick={() => setOpenAddMember(false)}>
              Hủy bỏ
            </Button>
            <Button
              type="button"
              onClick={() => upsertMemberMutation.mutate()}
              disabled={!memberEmail.trim() || upsertMemberMutation.isPending}
            >
              Lưu vai trò thành viên
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      {/* 8. Cấp quyền xem liên họ */}
      <Sheet open={openGrantAccess} onOpenChange={setOpenGrantAccess}>
        <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
          <SheetHeader className="border-b px-5 py-4 pr-10">
            <SheetTitle className="text-base font-semibold">
              Cấp quyền xem liên họ (Con cháu bên ngoại / Thông gia)
            </SheetTitle>
            <SheetDescription className="text-xs sm:text-sm">
              Giúp con cháu bên ngoại điều hướng sang xem phả đồ dòng họ ngoại theo đúng phạm vi cho
              phép.
            </SheetDescription>
          </SheetHeader>
          <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto px-5 py-4">
            <FormField required htmlFor="gr-email" label="Thư điện tử người được cấp quyền">
              <Input
                type="email"
                id="gr-email"
                value={grantEmail}
                placeholder="nhap-email@vidu.vn"
                onChange={(e) => setGrantEmail(e.target.value)}
              />
            </FormField>
            <FormField required htmlFor="gr-level" label="Mức quyền cho phép">
              <select
                id="gr-level"
                value={grantLevel}
                className={SELECT_CLASS_NAME}
                onChange={(e) => setGrantLevel(e.target.value as CrossGenealogyAccessLevel)}
              >
                <option value="VIEW">Chỉ xem sổ phả được phép</option>
                <option value="PROPOSE">Xem & được gửi đề xuất bổ sung</option>
                <option value="EDITOR">Được phép cập nhật trực tiếp</option>
                <option value="ADMIN">Toàn quyền quản trị liên kết</option>
              </select>
            </FormField>
            <FormField htmlFor="gr-note" label="Ghi chú mối liên hệ họ hàng">
              <Input
                id="gr-note"
                value={grantNote}
                onChange={(e) => setGrantNote(e.target.value)}
                placeholder="Ví dụ: Cháu ngoại cụ bà Trần Thị Lan"
              />
            </FormField>
          </div>
          <SheetFooter className="flex-row justify-end gap-2 border-t px-5 py-3.5">
            <Button type="button" variant="outline" onClick={() => setOpenGrantAccess(false)}>
              Hủy bỏ
            </Button>
            <Button
              type="button"
              onClick={() => grantAccessMutation.mutate()}
              disabled={!grantEmail.trim() || grantAccessMutation.isPending}
            >
              Cấp quyền liên họ
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      {/* 9. Thêm quy tắc xưng hô riêng */}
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
