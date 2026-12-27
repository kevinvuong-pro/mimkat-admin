import { toast } from 'sonner';
import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Crown, Heart, Users, CheckCircle2, AlertTriangle } from 'lucide-react';

import type {
  Gender,
  BranchItem,
  CalendarType,
  LivingStatus,
  MarriageStatus,
  ParentChildType,
  MemberPositionType,
  GenealogyPersonItem,
} from '@/types/giapha';
import {
  Sheet,
  SheetTitle,
  SheetFooter,
  SheetHeader,
  SheetContent,
  SheetDescription,
} from '@/components/ui/sheet';
import {
  PARENT_CHILD_LABELS,
  MARRIAGE_STATUS_LABELS,
  toFriendlyVietnameseError,
} from '@/lib/giapha/vn-labels';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { addGenealogyPerson, getGenealogyPerson } from '@/services/giapha';
import { FormField, SELECT_CLASS_NAME } from '@/components/giapha/giapha-shared';

interface AddMemberSheetProps {
  open: boolean;
  genealogyId: string;
  branches: BranchItem[];
  isBranchAdminOnly: boolean;
  roster: GenealogyPersonItem[];
  defaultBranchId?: null | string;
  onAdded?: (personId: string) => void;
  onOpenChange: (open: boolean) => void;
}

function getApiErrorStatus(err: unknown): number | undefined {
  if (!err || typeof err !== 'object') return undefined;
  const e = err as { status?: number; statusCode?: number; response?: { status?: number } };
  return e.statusCode ?? e.status ?? e.response?.status;
}

export function AddMemberSheet({
  open,
  roster,
  onAdded,
  branches,
  genealogyId,
  onOpenChange,
  defaultBranchId,
  isBranchAdminOnly,
}: AddMemberSheetProps) {
  const queryClient = useQueryClient();

  // Person info state
  const [fullName, setFullName] = useState('');
  const [hometown, setHometown] = useState('');
  const [parentId, setParentId] = useState('');
  const [spouseId, setSpouseId] = useState('');
  const [biography, setBiography] = useState('');
  const [birthYear, setBirthYear] = useState('');
  const [deathYear, setDeathYear] = useState('');
  const [birthOrder, setBirthOrder] = useState('');
  const [branchRole, setBranchRole] = useState('');
  const [commonName, setCommonName] = useState('');
  const [marriageId, setMarriageId] = useState('');
  const [occupation, setOccupation] = useState('');
  const [courtesyName, setCourtesyName] = useState('');
  const [gender, setGender] = useState<Gender>('MALE');
  const [birthDateText, setBirthDateText] = useState('');
  const [allowDuplicate, setAllowDuplicate] = useState(false);
  const [marriageStartYear, setMarriageStartYear] = useState('');
  // Genealogy placement state
  const [branchId, setBranchId] = useState(defaultBranchId ?? '');
  const [birthCalendar, setBirthCalendar] = useState<CalendarType>('SOLAR');
  const [livingStatus, setLivingStatus] = useState<LivingStatus>('UNKNOWN');
  // Duplicate warning state
  const [duplicateWarning, setDuplicateWarning] = useState<null | string>(null);
  const [marriageStatus, setMarriageStatus] = useState<MarriageStatus>('CURRENT');
  const [relationType, setRelationType] = useState<ParentChildType>('BIOLOGICAL_FATHER');

  const hasExistingMembers = roster.length > 0;
  const initialPosition: MemberPositionType =
    !hasExistingMembers && !isBranchAdminOnly ? 'ROOT' : 'CHILD';

  // Position state
  const [positionType, setPositionType] = useState<MemberPositionType>(initialPosition);
  // Sync defaults when opening
  useEffect(() => {
    if (open) {
      setPositionType(!hasExistingMembers && !isBranchAdminOnly ? 'ROOT' : 'CHILD');
      setBranchId(defaultBranchId ?? '');
      setDuplicateWarning(null);
      setAllowDuplicate(false);
    }
  }, [open, hasExistingMembers, isBranchAdminOnly, defaultBranchId]);

  // Fetch selected parent details to load their marriages
  const parentDetailQuery = useQuery({
    queryKey: ['genealogy-person', genealogyId, parentId],
    enabled: open && positionType === 'CHILD' && Boolean(parentId),
    queryFn: () => getGenealogyPerson(genealogyId, parentId),
  });

  // Reset marriage selection when parent changes & auto-default relationType
  const selectedParent = roster.find((r) => r.personId === parentId);
  const selectedSpouse = roster.find((r) => r.personId === spouseId);
  const parentMarriages = parentDetailQuery.data?.marriages ?? [];

  useEffect(() => {
    if (!selectedParent) return;
    if (selectedParent.person.gender === 'FEMALE') {
      setRelationType('BIOLOGICAL_MOTHER');
    } else if (selectedParent.person.gender === 'MALE') {
      setRelationType('BIOLOGICAL_FATHER');
    } else {
      setRelationType('UNKNOWN_PARENT');
    }
    if (!isBranchAdminOnly && selectedParent.branchId) {
      setBranchId(selectedParent.branchId);
    }
  }, [selectedParent, isBranchAdminOnly]);

  // Auto-select single marriage when parent has exactly 1 marriage
  useEffect(() => {
    if (parentMarriages.length === 1 && !marriageId) {
      setMarriageId(parentMarriages[0].id);
    }
  }, [parentMarriages, marriageId]);

  const resetForm = () => {
    setFullName('');
    setCommonName('');
    setCourtesyName('');
    setGender('MALE');
    setLivingStatus('UNKNOWN');
    setBirthCalendar('SOLAR');
    setBirthYear('');
    setDeathYear('');
    setBirthDateText('');
    setHometown('');
    setOccupation('');
    setBiography('');
    setParentId('');
    setMarriageId('');
    setSpouseId('');
    setMarriageStartYear('');
    setMarriageStatus('CURRENT');
    setBirthOrder('');
    setBranchRole('');
    setDuplicateWarning(null);
    setAllowDuplicate(false);
  };

  const addMutation = useMutation({
    onError: (err: unknown) => {
      const status = getApiErrorStatus(err);
      const msg = toFriendlyVietnameseError(err, 'Không thể thêm tộc nhân vào sổ gia phả.');
      if (status === 409) {
        setDuplicateWarning(msg);
      } else {
        toast.error(msg);
      }
    },
    mutationFn: () =>
      addGenealogyPerson(genealogyId, {
        gender,
        livingStatus,
        positionType,
        birthCalendar,
        allowDuplicate,
        fullName: fullName.trim(),
        hometown: hometown.trim() || undefined,
        biography: biography.trim() || undefined,
        branchRole: branchRole.trim() || undefined,
        commonName: commonName.trim() || undefined,
        occupation: occupation.trim() || undefined,
        courtesyName: courtesyName.trim() || undefined,
        birthDateText: birthDateText.trim() || undefined,
        birthYear: birthYear ? Number(birthYear) : undefined,
        deathYear: deathYear ? Number(deathYear) : undefined,
        parentId: positionType === 'CHILD' ? parentId : undefined,
        spouseId: positionType === 'SPOUSE' ? spouseId : undefined,
        birthOrderInFamily: birthOrder ? Number(birthOrder) : undefined,
        relationType: positionType === 'CHILD' ? relationType : undefined,
        marriageStatus: positionType === 'SPOUSE' ? marriageStatus : undefined,
        branchId: (isBranchAdminOnly ? defaultBranchId : branchId) || undefined,
        marriageId: positionType === 'CHILD' && marriageId ? marriageId : undefined,
        marriageStartYear:
          positionType === 'SPOUSE' && marriageStartYear ? Number(marriageStartYear) : undefined,
      }),
    onSuccess: (created) => {
      toast.success('Đã thêm tộc nhân vào sổ phả và cập nhật cây gia phả');
      void queryClient.invalidateQueries({ queryKey: ['genealogy', genealogyId] });
      void queryClient.invalidateQueries({ queryKey: ['genealogy-persons', genealogyId] });
      void queryClient.invalidateQueries({ queryKey: ['tree', genealogyId] });
      resetForm();
      onOpenChange(false);
      onAdded?.(created.personId);
    },
  });

  // Compute live placement preview text
  let previewGeneration: null | number = null;
  let previewBranchName: null | string = null;
  if (positionType === 'ROOT') {
    previewGeneration = 1;
  } else if (positionType === 'CHILD' && selectedParent) {
    previewGeneration =
      selectedParent.generationIndex !== null && selectedParent.generationIndex !== undefined
        ? selectedParent.generationIndex + 1
        : null;
    previewBranchName =
      branches.find((b) => b.id === (branchId || selectedParent.branchId))?.name ??
      selectedParent.branch?.name ??
      null;
  } else if (positionType === 'SPOUSE' && selectedSpouse) {
    previewGeneration = selectedSpouse.generationIndex ?? null;
    previewBranchName =
      branches.find((b) => b.id === (branchId || selectedSpouse.branchId))?.name ??
      selectedSpouse.branch?.name ??
      null;
  }

  const isPositionValid =
    positionType === 'ROOT' ||
    (positionType === 'CHILD' && Boolean(parentId)) ||
    (positionType === 'SPOUSE' && Boolean(spouseId));

  const canSubmit = Boolean(fullName.trim()) && isPositionValid && !addMutation.isPending;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-2xl">
        <SheetHeader className="border-b px-5 py-4 pr-10">
          <SheetTitle className="text-base font-semibold">
            Thêm tộc nhân mới vào sổ gia phả
          </SheetTitle>
          <SheetDescription className="text-xs sm:text-sm">
            Nhập thông tin cá nhân và chọn đúng vị trí trên cây gia phả để hệ thống tự động xếp đời,
            chi phái và hiển thị ngay lên phả đồ.
          </SheetDescription>
        </SheetHeader>

        <form
          className="flex min-h-0 flex-1 flex-col"
          onSubmit={(e) => {
            e.preventDefault();
            if (!canSubmit) return;
            addMutation.mutate();
          }}
        >
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-4">
            {/* Bước 1: Vị trí trên cây gia phả */}
            <section className="space-y-3">
              <div>
                <h3 className="text-foreground text-sm font-semibold">
                  1. Vị trí của người này trên cây gia phả{' '}
                  <span className="text-destructive">*</span>
                </h3>
                <p className="text-muted-foreground text-xs">
                  Bắt buộc chọn quan hệ để người này xuất hiện đúng chỗ trên phả đồ.
                </p>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-3">
                <button
                  type="button"
                  disabled={!hasExistingMembers}
                  onClick={() => {
                    setPositionType('CHILD');
                    setDuplicateWarning(null);
                  }}
                  className={`flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                    positionType === 'CHILD'
                      ? 'border-primary bg-primary/8 text-foreground ring-primary/30 ring-1'
                      : 'border-border hover:bg-muted/50'
                  }`}
                >
                  <span className="flex items-center gap-1.5 text-sm font-semibold">
                    <Users className="text-primary size-4" />
                    Con cái
                  </span>
                  <span className="text-muted-foreground text-xs">
                    Con ruột, con nuôi hoặc con riêng của người đã có
                  </span>
                </button>

                <button
                  type="button"
                  disabled={!hasExistingMembers}
                  onClick={() => {
                    setPositionType('SPOUSE');
                    setDuplicateWarning(null);
                  }}
                  className={`flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                    positionType === 'SPOUSE'
                      ? 'border-primary bg-primary/8 text-foreground ring-primary/30 ring-1'
                      : 'border-border hover:bg-muted/50'
                  }`}
                >
                  <span className="flex items-center gap-1.5 text-sm font-semibold">
                    <Heart className="size-4 text-rose-500" />
                    Vợ / Chồng
                  </span>
                  <span className="text-muted-foreground text-xs">
                    Phối ngẫu (dâu / rể) kết hôn với tộc nhân đã có
                  </span>
                </button>

                {!isBranchAdminOnly && (
                  <button
                    type="button"
                    onClick={() => {
                      setPositionType('ROOT');
                      setDuplicateWarning(null);
                    }}
                    className={`flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-colors ${
                      positionType === 'ROOT'
                        ? 'border-primary bg-primary/8 text-foreground ring-primary/30 ring-1'
                        : 'border-border hover:bg-muted/50'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 text-sm font-semibold">
                      <Crown className="size-4 text-amber-500" />
                      Thủy Tổ gốc
                    </span>
                    <span className="text-muted-foreground text-xs">
                      Đời thứ 1 — người khởi đầu cây gia phả
                    </span>
                  </button>
                )}
              </div>

              {positionType === 'CHILD' && (
                <div className="bg-muted/35 space-y-3 rounded-xl border p-3.5">
                  <FormField required htmlFor="am-parent" label="Là con của ai? (Chọn Cha hoặc Mẹ)">
                    <select
                      required
                      id="am-parent"
                      value={parentId}
                      className={SELECT_CLASS_NAME}
                      onChange={(e) => {
                        setParentId(e.target.value);
                        setMarriageId('');
                      }}
                    >
                      <option value="">-- Chọn Cha hoặc Mẹ đang có trong sổ --</option>
                      {roster.map((gp) => (
                        <option key={gp.personId} value={gp.personId}>
                          {gp.localName || gp.person.fullName}
                          {gp.generationIndex ? ` (Đời ${gp.generationIndex})` : ''}
                          {gp.person.birthYear ? ` — Sinh ${gp.person.birthYear}` : ''}
                        </option>
                      ))}
                    </select>
                  </FormField>

                  {parentId && parentMarriages.length > 0 && (
                    <FormField
                      htmlFor="am-marriage"
                      label="Thuộc cuộc hôn nhân (tự động nối cả Cha lẫn Mẹ)"
                      hint="Khuyên chọn khi cha/mẹ có nhiều đời vợ/chồng để con hiển thị đúng nhánh."
                    >
                      <select
                        id="am-marriage"
                        value={marriageId}
                        className={SELECT_CLASS_NAME}
                        onChange={(e) => setMarriageId(e.target.value)}
                      >
                        <option value="">-- Không gắn cuộc hôn nhân cụ thể --</option>
                        {parentMarriages.map((m) => (
                          <option key={m.id} value={m.id}>
                            Với {m.spouse.fullName}
                            {m.marriageOrder ? ` (Đời hôn nhân thứ ${m.marriageOrder})` : ''}
                            {m.startYear ? ` — Cưới ${m.startYear}` : ''}
                          </option>
                        ))}
                      </select>
                    </FormField>
                  )}

                  <div className="grid gap-3 sm:grid-cols-2">
                    <FormField htmlFor="am-reltype" label="Loại quan hệ cha mẹ – con">
                      <select
                        id="am-reltype"
                        value={relationType}
                        className={SELECT_CLASS_NAME}
                        onChange={(e) => setRelationType(e.target.value as ParentChildType)}
                      >
                        {Object.entries(PARENT_CHILD_LABELS).map(([k, label]) => (
                          <option key={k} value={k}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </FormField>

                    <FormField
                      htmlFor="am-order"
                      label="Thứ tự sinh (Con thứ mấy)"
                      hint="Ví dụ: 1 là con trưởng, 2 là con thứ hai"
                    >
                      <Input
                        min={1}
                        id="am-order"
                        type="number"
                        value={birthOrder}
                        placeholder="Ví dụ: 1, 2, 3..."
                        onChange={(e) => setBirthOrder(e.target.value)}
                      />
                    </FormField>
                  </div>
                </div>
              )}

              {positionType === 'SPOUSE' && (
                <div className="bg-muted/35 space-y-3 rounded-xl border p-3.5">
                  <FormField required htmlFor="am-spouse" label="Là vợ hoặc chồng của ai?">
                    <select
                      required
                      id="am-spouse"
                      value={spouseId}
                      className={SELECT_CLASS_NAME}
                      onChange={(e) => setSpouseId(e.target.value)}
                    >
                      <option value="">-- Chọn tộc nhân đang có trong sổ --</option>
                      {roster.map((gp) => (
                        <option key={gp.personId} value={gp.personId}>
                          {gp.localName || gp.person.fullName}
                          {gp.generationIndex ? ` (Đời ${gp.generationIndex})` : ''}
                          {gp.person.birthYear ? ` — Sinh ${gp.person.birthYear}` : ''}
                        </option>
                      ))}
                    </select>
                  </FormField>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <FormField htmlFor="am-mstatus" label="Tình trạng hôn nhân">
                      <select
                        id="am-mstatus"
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

                    <FormField htmlFor="am-myear" label="Năm kết hôn (tùy chọn)">
                      <Input
                        id="am-myear"
                        type="number"
                        placeholder="Ví dụ: 1995"
                        value={marriageStartYear}
                        onChange={(e) => setMarriageStartYear(e.target.value)}
                      />
                    </FormField>
                  </div>
                </div>
              )}

              {/* Live preview banner */}
              {isPositionValid && (
                <div className="flex items-start gap-2 rounded-lg border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs text-emerald-900 dark:text-emerald-200">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span>
                    {positionType === 'ROOT' &&
                      'Sau khi lưu, người này sẽ được đặt làm Thủy Tổ gốc (Đời thứ 1) của cây gia phả.'}
                    {positionType === 'CHILD' && selectedParent && (
                      <>
                        Hệ thống sẽ nối làm con của{' '}
                        <strong>
                          {selectedParent.localName || selectedParent.person.fullName}
                        </strong>
                        {previewGeneration !== null ? (
                          <>
                            , tự động xếp vào <strong>Đời thứ {previewGeneration}</strong>
                          </>
                        ) : null}
                        {previewBranchName ? (
                          <>
                            {' '}
                            thuộc <strong>{previewBranchName}</strong>
                          </>
                        ) : null}
                        .
                      </>
                    )}
                    {positionType === 'SPOUSE' && selectedSpouse && (
                      <>
                        Hệ thống sẽ ghi nhận là phối ngẫu (Dâu/Rể) của{' '}
                        <strong>
                          {selectedSpouse.localName || selectedSpouse.person.fullName}
                        </strong>
                        {previewGeneration !== null ? (
                          <>
                            , cùng <strong>Đời thứ {previewGeneration}</strong>
                          </>
                        ) : null}{' '}
                        và hiển thị cạnh nhau trên cây gia phả.
                      </>
                    )}
                  </span>
                </div>
              )}
            </section>

            {/* Bước 2: Thông tin cá nhân */}
            <section className="space-y-3 border-t pt-4">
              <div>
                <h3 className="text-foreground text-sm font-semibold">2. Thông tin cá nhân</h3>
                <p className="text-muted-foreground text-xs">
                  Chỉ bắt buộc Họ và tên. Các thông tin chưa rõ có thể bổ sung sau.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <FormField
                  required
                  label="Họ và tên"
                  htmlFor="am-fullname"
                  className="sm:col-span-2"
                >
                  <Input
                    required
                    id="am-fullname"
                    value={fullName}
                    placeholder="Ví dụ: Nguyễn Văn An"
                    onChange={(e) => {
                      setFullName(e.target.value);
                      if (duplicateWarning) setDuplicateWarning(null);
                    }}
                  />
                </FormField>

                <FormField label="Giới tính" htmlFor="am-gender">
                  <select
                    id="am-gender"
                    value={gender}
                    className={SELECT_CLASS_NAME}
                    onChange={(e) => setGender(e.target.value as Gender)}
                  >
                    <option value="MALE">Nam</option>
                    <option value="FEMALE">Nữ</option>
                    <option value="OTHER">Khác</option>
                    <option value="UNKNOWN">Chưa rõ</option>
                  </select>
                </FormField>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <FormField htmlFor="am-common" label="Tên thường gọi">
                  <Input
                    id="am-common"
                    value={commonName}
                    placeholder="Ví dụ: Ông Cả An"
                    onChange={(e) => setCommonName(e.target.value)}
                  />
                </FormField>
                <FormField htmlFor="am-courtesy" label="Tên tự / Tên hiệu / Tên thụy">
                  <Input
                    id="am-courtesy"
                    value={courtesyName}
                    placeholder="Ví dụ: Tự Phúc Tâm"
                    onChange={(e) => setCourtesyName(e.target.value)}
                  />
                </FormField>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <FormField label="Tình trạng" htmlFor="am-living">
                  <select
                    id="am-living"
                    value={livingStatus}
                    className={SELECT_CLASS_NAME}
                    onChange={(e) => setLivingStatus(e.target.value as LivingStatus)}
                  >
                    <option value="UNKNOWN">Chưa rõ</option>
                    <option value="ALIVE">Còn sống</option>
                    <option value="DECEASED">Đã mất</option>
                  </select>
                </FormField>
                <FormField label="Năm sinh" htmlFor="am-byear">
                  <Input
                    id="am-byear"
                    type="number"
                    value={birthYear}
                    placeholder="Ví dụ: 1965"
                    onChange={(e) => {
                      setBirthYear(e.target.value);
                      if (duplicateWarning) setDuplicateWarning(null);
                    }}
                  />
                </FormField>
                <FormField htmlFor="am-dyear" label="Năm mất (nếu có)">
                  <Input
                    id="am-dyear"
                    type="number"
                    value={deathYear}
                    placeholder="Ví dụ: 2020"
                    onChange={(e) => setDeathYear(e.target.value)}
                  />
                </FormField>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <FormField htmlFor="am-bcal" label="Lịch ghi ngày sinh">
                  <select
                    id="am-bcal"
                    value={birthCalendar}
                    className={SELECT_CLASS_NAME}
                    onChange={(e) => setBirthCalendar(e.target.value as CalendarType)}
                  >
                    <option value="SOLAR">Dương lịch</option>
                    <option value="LUNAR">Âm lịch</option>
                  </select>
                </FormField>
                <FormField htmlFor="am-btext" label="Ghi chú ngày sinh (theo phả cũ)">
                  <Input
                    id="am-btext"
                    value={birthDateText}
                    placeholder="Ví dụ: Khoảng năm Ất Tỵ"
                    onChange={(e) => setBirthDateText(e.target.value)}
                  />
                </FormField>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <FormField htmlFor="am-branch" label="Chi / nhánh">
                  <select
                    id="am-branch"
                    disabled={isBranchAdminOnly}
                    className={SELECT_CLASS_NAME}
                    onChange={(e) => setBranchId(e.target.value)}
                    value={isBranchAdminOnly ? (defaultBranchId ?? '') : branchId}
                  >
                    {!isBranchAdminOnly && <option value="">Theo cha/mẹ hoặc chưa phân chi</option>}
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </FormField>
                <FormField htmlFor="am-role" label="Vai trò trong chi (tùy chọn)">
                  <Input
                    id="am-role"
                    value={branchRole}
                    placeholder="Ví dụ: Trưởng chi, Thành viên..."
                    onChange={(e) => setBranchRole(e.target.value)}
                  />
                </FormField>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <FormField label="Quê quán" htmlFor="am-hometown">
                  <Input
                    id="am-hometown"
                    value={hometown}
                    placeholder="Ví dụ: Nam Trực, Nam Định"
                    onChange={(e) => setHometown(e.target.value)}
                  />
                </FormField>
                <FormField htmlFor="am-occ" label="Nghề nghiệp / Chức vụ">
                  <Input
                    id="am-occ"
                    value={occupation}
                    placeholder="Ví dụ: Giáo viên, Bác sĩ..."
                    onChange={(e) => setOccupation(e.target.value)}
                  />
                </FormField>
              </div>

              <FormField htmlFor="am-bio" label="Tiểu sử / Ghi chú ngắn">
                <Textarea
                  rows={2}
                  id="am-bio"
                  value={biography}
                  placeholder="Thông tin bổ sung nếu có..."
                  onChange={(e) => setBiography(e.target.value)}
                />
              </FormField>
            </section>

            {/* Cảnh báo trùng tên */}
            {duplicateWarning && (
              <div className="space-y-2 rounded-xl border border-amber-500/45 bg-amber-500/10 p-3.5 text-sm">
                <div className="flex items-start gap-2 font-medium text-amber-900 dark:text-amber-200">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />
                  <span>{duplicateWarning}</span>
                </div>
                <label className="flex cursor-pointer items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={allowDuplicate}
                    className="accent-primary size-4"
                    onChange={(e) => setAllowDuplicate(e.target.checked)}
                  />
                  Tôi xác nhận đây là người khác trùng tên và vẫn muốn thêm vào sổ gia phả.
                </label>
              </div>
            )}
          </div>

          <SheetFooter className="flex-row justify-end gap-2 border-t px-5 py-3.5">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                onOpenChange(false);
              }}
            >
              Hủy bỏ
            </Button>
            <Button type="submit" disabled={!canSubmit}>
              {addMutation.isPending ? 'Đang lưu & cập nhật cây...' : 'Lưu tộc nhân vào sổ phả'}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
