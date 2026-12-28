'use client';

import { toast } from 'sonner';
import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Send, User, Edit3, Heart, Users, Trash2, GitFork } from 'lucide-react';

import type {
  Gender,
  LivingStatus,
  MarriageStatus,
  ParentChildType,
  GenealogyPersonItem,
} from '@/types/giapha';
import {
  createMarriage,
  updateMarriage,
  createParentChild,
  updateParentChild,
  getGenealogyPerson,
  createApprovalRequest,
  removeGenealogyPerson,
  updateGenealogyPerson,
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
  getGenderLabel,
  getCalendarLabel,
  getParentChildLabel,
  PARENT_CHILD_LABELS,
  getLivingStatusLabel,
  getMarriageStatusLabel,
  MARRIAGE_STATUS_LABELS,
  toFriendlyVietnameseError,
} from '@/lib/giapha/vn-labels';
import {
  FormField,
  SELECT_CLASS_NAME,
  ConfirmActionButton,
} from '@/components/giapha/giapha-shared';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';

type SheetMode =
  | 'view'
  | 'edit-person'
  | 'add-marriage'
  | 'edit-marriage'
  | 'add-parent-child'
  | 'edit-parent-child';

interface MemberProfileSheetProps {
  isAdmin: boolean;
  genealogyId: string;
  onClose: () => void;
  personId: null | string;
  roster: GenealogyPersonItem[];
  onSelectPerson?: (personId: string) => void;
}

export function MemberProfileSheet({
  roster,
  isAdmin,
  onClose,
  personId,
  genealogyId,
  onSelectPerson,
}: MemberProfileSheetProps) {
  const queryClient = useQueryClient();

  // Person edit state
  const [notes, setNotes] = useState('');
  const [reason, setReason] = useState('');
  const [fullName, setFullName] = useState('');
  const [hometown, setHometown] = useState('');
  const [relNotes, setRelNotes] = useState('');
  const [biography, setBiography] = useState('');
  const [birthYear, setBirthYear] = useState('');
  const [deathYear, setDeathYear] = useState('');
  const [birthPlace, setBirthPlace] = useState('');
  const [commonName, setCommonName] = useState('');
  const [occupation, setOccupation] = useState('');
  const [burialPlace, setBurialPlace] = useState('');
  const [mode, setMode] = useState<SheetMode>('view');
  const [courtesyName, setCourtesyName] = useState('');
  const [marriageNotes, setMarriageNotes] = useState('');
  const [marriageOrder, setMarriageOrder] = useState('');
  const [spouseName, setSpouseName] = useState('');
  const [spouseBirthYear, setSpouseBirthYear] = useState('');
  const [spouseGender, setSpouseGender] = useState<Gender>('UNKNOWN');
  const [newRelPersonName, setNewRelPersonName] = useState('');
  const [newRelBirthYear, setNewRelBirthYear] = useState('');
  const [newRelGender, setNewRelGender] = useState<Gender>('UNKNOWN');
  const [relBirthOrder, setRelBirthOrder] = useState('');
  const [relMarriageId, setRelMarriageId] = useState('');
  const [gender, setGender] = useState<Gender>('UNKNOWN');
  const [generationIndex, setGenerationIndex] = useState('');
  const [historicalNotes, setHistoricalNotes] = useState('');
  const [marriageEndYear, setMarriageEndYear] = useState('');
  const [marriageStartYear, setMarriageStartYear] = useState('');
  const [birthOrderInFamily, setBirthOrderInFamily] = useState('');
  // Parent-Child form state
  const [editingRelId, setEditingRelId] = useState<null | string>(null);
  const [livingStatus, setLivingStatus] = useState<LivingStatus>('UNKNOWN');
  const [relType, setRelType] = useState<ParentChildType>('BIOLOGICAL_FATHER');
  const [relDirection, setRelDirection] = useState<'CHILD' | 'PARENT'>('CHILD');
  // Marriage form state
  const [editingMarriageId, setEditingMarriageId] = useState<null | string>(null);
  const [marriageStatus, setMarriageStatus] = useState<MarriageStatus>('CURRENT');

  useEffect(() => {
    setMode('view');
    setReason('');
  }, [personId]);

  const query = useQuery({
    enabled: Boolean(genealogyId && personId),
    queryKey: ['genealogy-person', genealogyId, personId],
    queryFn: () => getGenealogyPerson(genealogyId, personId!),
  });

  const data = query.data;

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['genealogy', genealogyId] });
    void queryClient.invalidateQueries({ queryKey: ['genealogy-persons', genealogyId] });
    void queryClient.invalidateQueries({ queryKey: ['genealogy-person', genealogyId, personId] });
    void queryClient.invalidateQueries({ queryKey: ['tree', genealogyId] });
    void queryClient.invalidateQueries({ queryKey: ['approvals'] });
  };

  const startEditPerson = () => {
    if (!data) return;
    setFullName(data.person.fullName);
    setCommonName(data.person.commonName ?? '');
    setCourtesyName(data.person.courtesyName ?? '');
    setGender(data.person.gender);
    setLivingStatus(data.person.livingStatus);
    setBirthYear(data.person.birthYear ? String(data.person.birthYear) : '');
    setDeathYear(data.person.deathYear ? String(data.person.deathYear) : '');
    setHometown(data.person.hometown ?? '');
    setBirthPlace(data.person.birthPlace ?? '');
    setBurialPlace(data.person.burialPlace ?? '');
    setOccupation(data.person.occupation ?? '');
    setBiography(data.person.biography ?? '');
    setHistoricalNotes(data.person.historicalNotes ?? '');
    setNotes(data.person.notes ?? '');
    setGenerationIndex(data.generationIndex != null ? String(data.generationIndex) : '');
    setBirthOrderInFamily(data.birthOrderInFamily != null ? String(data.birthOrderInFamily) : '');
    setReason('');
    setMode('edit-person');
  };

  const startAddMarriage = () => {
    setEditingMarriageId(null);
    setSpouseName('');
    setSpouseBirthYear('');
    setSpouseGender(data?.person.gender === 'MALE' ? 'FEMALE' : data?.person.gender === 'FEMALE' ? 'MALE' : 'UNKNOWN');
    setMarriageStatus('CURRENT');
    setMarriageStartYear('');
    setMarriageEndYear('');
    setMarriageOrder('');
    setMarriageNotes('');
    setReason('');
    setMode('add-marriage');
  };

  const startEditMarriage = (m: NonNullable<typeof data>['marriages'][number]) => {
    setEditingMarriageId(m.id);
    setMarriageStatus(m.status);
    setMarriageStartYear(m.startYear ? String(m.startYear) : '');
    setMarriageEndYear(m.endYear ? String(m.endYear) : '');
    setMarriageOrder(m.marriageOrder ? String(m.marriageOrder) : '');
    setMarriageNotes(m.notes ?? '');
    setReason('');
    setMode('edit-marriage');
  };

  const startAddParentChild = () => {
    setEditingRelId(null);
    setRelDirection('CHILD');
    setNewRelPersonName('');
    setNewRelBirthYear('');
    setNewRelGender('UNKNOWN');
    setRelType(data?.person.gender === 'FEMALE' ? 'BIOLOGICAL_MOTHER' : 'BIOLOGICAL_FATHER');
    setRelMarriageId('');
    setRelBirthOrder('');
    setRelNotes('');
    setReason('');
    setMode('add-parent-child');
  };

  const startEditParentChild = (rel: {
    id: string;
    notes?: null | string;
    birthOrder?: null | number;
    marriageId?: null | string;
    relationType: ParentChildType;
  }) => {
    setEditingRelId(rel.id);
    setRelType(rel.relationType);
    setRelMarriageId(rel.marriageId ?? '');
    setRelBirthOrder(rel.birthOrder != null ? String(rel.birthOrder) : '');
    setRelNotes(rel.notes ?? '');
    setReason('');
    setMode('edit-parent-child');
  };

  const savePersonMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể lưu thông tin thành viên.')),
    mutationFn: async (): Promise<unknown> => {
      const payload = {
        gender,
        livingStatus,
        fullName: fullName.trim(),
        notes: notes.trim() || undefined,
        hometown: hometown.trim() || undefined,
        biography: biography.trim() || undefined,
        birthPlace: birthPlace.trim() || undefined,
        commonName: commonName.trim() || undefined,
        occupation: occupation.trim() || undefined,
        burialPlace: burialPlace.trim() || undefined,
        courtesyName: courtesyName.trim() || undefined,
        birthYear: birthYear ? Number(birthYear) : undefined,
        deathYear: deathYear ? Number(deathYear) : undefined,
        historicalNotes: historicalNotes.trim() || undefined,
        generationIndex: generationIndex ? Number(generationIndex) : undefined,
        birthOrderInFamily: birthOrderInFamily ? Number(birthOrderInFamily) : undefined,
      };
      if (isAdmin) {
        return updateGenealogyPerson(genealogyId, personId!, payload);
      }
      return createApprovalRequest({
        genealogyId,
        entityId: personId!,
        actionType: 'UPDATE',
        entityType: 'Person',
        proposedData: payload,
        reason: reason.trim() || 'Đề xuất chỉnh sửa thông tin cá nhân',
      });
    },
    onSuccess: () => {
      toast.success(
        isAdmin
          ? 'Đã cập nhật thông tin thành viên'
          : 'Đã gửi đề xuất chỉnh sửa để Quản trị viên phê duyệt',
      );
      setMode('view');
      invalidate();
    },
  });

  const removeMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể gỡ thành viên khỏi sổ gia phả.')),
    mutationFn: () => removeGenealogyPerson(genealogyId, personId!),
    onSuccess: () => {
      toast.success('Đã gỡ thành viên khỏi sổ gia phả');
      invalidate();
      onClose();
    },
  });

  const saveMarriageMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể lưu quan hệ hôn nhân.')),
    mutationFn: async (): Promise<unknown> => {
      if (mode === 'add-marriage') {
        const payload = {
          personAId: personId!,
          status: marriageStatus,
          spouseGender,
          spouseName: spouseName.trim(),
          notes: marriageNotes.trim() || undefined,
          endYear: marriageEndYear ? Number(marriageEndYear) : undefined,
          spouseBirthYear: spouseBirthYear ? Number(spouseBirthYear) : undefined,
          marriageOrderA: marriageOrder ? Number(marriageOrder) : undefined,
          startYear: marriageStartYear ? Number(marriageStartYear) : undefined,
        };
        if (isAdmin) return createMarriage(genealogyId, payload);
        return createApprovalRequest({
          genealogyId,
          actionType: 'CREATE',
          proposedData: payload,
          entityType: 'Marriage',
          reason: reason.trim() || 'Đề xuất thêm mới hôn nhân',
        });
      }
      const payload = {
        status: marriageStatus,
        notes: marriageNotes.trim() || undefined,
        endYear: marriageEndYear ? Number(marriageEndYear) : undefined,
        marriageOrderA: marriageOrder ? Number(marriageOrder) : undefined,
        startYear: marriageStartYear ? Number(marriageStartYear) : undefined,
      };
      if (isAdmin) return updateMarriage(genealogyId, editingMarriageId!, payload);
      return createApprovalRequest({
        genealogyId,
        actionType: 'UPDATE',
        proposedData: payload,
        entityType: 'Marriage',
        entityId: editingMarriageId!,
        reason: reason.trim() || 'Đề xuất chỉnh sửa hôn nhân',
      });
    },
    onSuccess: () => {
      toast.success(
        isAdmin
          ? mode === 'add-marriage'
            ? 'Đã thêm quan hệ hôn nhân'
            : 'Đã cập nhật quan hệ hôn nhân'
          : 'Đã gửi đề xuất hôn nhân để Quản trị viên phê duyệt',
      );
      setMode('view');
      invalidate();
    },
  });

  const saveParentChildMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể lưu quan hệ huyết thống.')),
    mutationFn: async (): Promise<unknown> => {
      if (mode === 'add-parent-child') {
        const payload = {
          relationType: relType,
          newPersonGender: newRelGender,
          notes: relNotes.trim() || undefined,
          marriageId: relMarriageId || undefined,
          newPersonName: newRelPersonName.trim(),
          birthOrder: relBirthOrder ? Number(relBirthOrder) : undefined,
          newPersonBirthYear: newRelBirthYear ? Number(newRelBirthYear) : undefined,
          ...(relDirection === 'CHILD' ? { parentId: personId! } : { childId: personId! }),
        };
        if (isAdmin) return createParentChild(genealogyId, payload);
        return createApprovalRequest({
          genealogyId,
          actionType: 'CREATE',
          proposedData: payload,
          entityType: 'ParentChildRelationship',
          reason: reason.trim() || 'Đề xuất thêm mới quan hệ huyết thống',
        });
      }
      const payload = {
        relationType: relType,
        notes: relNotes.trim() || null,
        marriageId: relMarriageId || null,
        birthOrder: relBirthOrder ? Number(relBirthOrder) : null,
      };
      if (isAdmin) return updateParentChild(genealogyId, editingRelId!, payload);
      return createApprovalRequest({
        genealogyId,
        actionType: 'UPDATE',
        proposedData: payload,
        entityId: editingRelId!,
        entityType: 'ParentChildRelationship',
        reason: reason.trim() || 'Đề xuất chỉnh sửa quan hệ huyết thống',
      });
    },
    onSuccess: () => {
      toast.success(
        isAdmin
          ? mode === 'add-parent-child'
            ? 'Đã thêm quan hệ huyết thống'
            : 'Đã cập nhật quan hệ huyết thống'
          : 'Đã gửi đề xuất quan hệ huyết thống để Quản trị viên phê duyệt',
      );
      setMode('view');
      invalidate();
    },
  });

  const displayName = data ? data.localName || data.person.fullName : 'Thông tin thành viên';
  const actionPrefix = isAdmin ? '' : 'Đề xuất ';

  return (
    <Sheet open={Boolean(personId)} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-xl">
        <SheetHeader className="border-b px-5 py-4 pr-10">
          <SheetTitle className="flex items-center gap-2 text-base font-semibold">
            <User className="text-primary size-4" />
            {displayName}
          </SheetTitle>
          <SheetDescription className="text-xs sm:text-sm">
            {data
              ? [
                  data.generationIndex ? `Đời thứ ${data.generationIndex}` : 'Chưa ghi đời',
                  data.isPrimaryAncestor ? 'Thủy Tổ gốc' : !data.isPatrilineal ? 'Dâu / Rể' : null,
                ]
                  .filter(Boolean)
                  .join(' • ')
              : 'Đang tải thông tin...'}
          </SheetDescription>
        </SheetHeader>

        {query.isLoading ? (
          <div className="text-muted-foreground flex flex-1 items-center justify-center p-6 text-sm">
            Đang mở thông tin thành viên...
          </div>
        ) : query.isError || !data ? (
          <div className="text-muted-foreground flex flex-1 items-center justify-center p-6 text-center text-sm">
            {toFriendlyVietnameseError(query.error, 'Không thể tải thông tin thành viên này.')}
          </div>
        ) : mode === 'edit-person' ? (
          <form
            className="flex min-h-0 flex-1 flex-col"
            onSubmit={(e) => {
              e.preventDefault();
              if (!fullName.trim()) return;
              savePersonMutation.mutate();
            }}
          >
            <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto px-5 py-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <FormField required htmlFor="mp-name" label="Họ và tên" className="sm:col-span-2">
                  <Input
                    required
                    id="mp-name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </FormField>
                <FormField label="Giới tính" htmlFor="mp-gender">
                  <select
                    id="mp-gender"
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
                <FormField htmlFor="mp-common" label="Tên thường gọi">
                  <Input
                    id="mp-common"
                    value={commonName}
                    onChange={(e) => setCommonName(e.target.value)}
                  />
                </FormField>
                <FormField htmlFor="mp-courtesy" label="Tên tự / Tên hiệu">
                  <Input
                    id="mp-courtesy"
                    value={courtesyName}
                    onChange={(e) => setCourtesyName(e.target.value)}
                  />
                </FormField>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <FormField label="Tình trạng" htmlFor="mp-living">
                  <select
                    id="mp-living"
                    value={livingStatus}
                    className={SELECT_CLASS_NAME}
                    onChange={(e) => setLivingStatus(e.target.value as LivingStatus)}
                  >
                    <option value="ALIVE">Còn sống</option>
                    <option value="DECEASED">Đã mất</option>
                    <option value="UNKNOWN">Chưa rõ</option>
                  </select>
                </FormField>
                <FormField label="Năm sinh" htmlFor="mp-byear">
                  <Input
                    id="mp-byear"
                    type="number"
                    value={birthYear}
                    onChange={(e) => setBirthYear(e.target.value)}
                  />
                </FormField>
                <FormField label="Năm mất" htmlFor="mp-dyear">
                  <Input
                    id="mp-dyear"
                    type="number"
                    value={deathYear}
                    onChange={(e) => setDeathYear(e.target.value)}
                  />
                </FormField>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <FormField label="Đời thứ" htmlFor="mp-gen">
                  <Input
                    id="mp-gen"
                    type="number"
                    value={generationIndex}
                    onChange={(e) => setGenerationIndex(e.target.value)}
                  />
                </FormField>
                <FormField htmlFor="mp-order" label="Thứ tự sinh (con thứ)">
                  <Input
                    id="mp-order"
                    type="number"
                    value={birthOrderInFamily}
                    onChange={(e) => setBirthOrderInFamily(e.target.value)}
                  />
                </FormField>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <FormField label="Quê quán" htmlFor="mp-hometown">
                  <Input
                    id="mp-hometown"
                    value={hometown}
                    onChange={(e) => setHometown(e.target.value)}
                  />
                </FormField>
                <FormField htmlFor="mp-occ" label="Nghề nghiệp / Học vị">
                  <Input
                    id="mp-occ"
                    value={occupation}
                    onChange={(e) => setOccupation(e.target.value)}
                  />
                </FormField>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <FormField label="Nơi sinh" htmlFor="mp-bplace">
                  <Input
                    id="mp-bplace"
                    value={birthPlace}
                    onChange={(e) => setBirthPlace(e.target.value)}
                  />
                </FormField>
                <FormField htmlFor="mp-burial" label="Nơi an táng">
                  <Input
                    id="mp-burial"
                    value={burialPlace}
                    onChange={(e) => setBurialPlace(e.target.value)}
                  />
                </FormField>
              </div>
              <FormField label="Tiểu sử" htmlFor="mp-bio">
                <Textarea
                  rows={3}
                  id="mp-bio"
                  value={biography}
                  onChange={(e) => setBiography(e.target.value)}
                />
              </FormField>
              <FormField label="Ghi chú" htmlFor="mp-notes">
                <Textarea
                  rows={2}
                  id="mp-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </FormField>
              {!isAdmin && (
                <FormField htmlFor="mp-reason" label="Lý do đề xuất chỉnh sửa">
                  <Textarea
                    rows={2}
                    id="mp-reason"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Ghi rõ căn cứ hoặc nguồn tư liệu để Quản trị viên dễ duyệt..."
                  />
                </FormField>
              )}
            </div>
            <SheetFooter className="border-t px-5 py-3">
              <Button type="button" variant="outline" onClick={() => setMode('view')}>
                Hủy
              </Button>
              <Button type="submit" disabled={!fullName.trim() || savePersonMutation.isPending}>
                {savePersonMutation.isPending
                  ? 'Đang xử lý...'
                  : isAdmin
                    ? 'Lưu thay đổi'
                    : 'Gửi đề xuất'}
              </Button>
            </SheetFooter>
          </form>
        ) : mode === 'add-marriage' || mode === 'edit-marriage' ? (
          <form
            className="flex min-h-0 flex-1 flex-col"
            onSubmit={(e) => {
              e.preventDefault();
              if (mode === 'add-marriage' && !spouseName.trim()) return;
              saveMarriageMutation.mutate();
            }}
          >
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
              {mode === 'add-marriage' && (
                <>
                  <FormField required htmlFor="m-spouse-name" label="Họ và tên vợ/chồng">
                    <Input
                      required
                      id="m-spouse-name"
                      value={spouseName}
                      placeholder="Nhập họ và tên người phối ngẫu..."
                      onChange={(e) => setSpouseName(e.target.value)}
                    />
                  </FormField>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <FormField htmlFor="m-spouse-gender" label="Giới tính">
                      <select
                        id="m-spouse-gender"
                        value={spouseGender}
                        className={SELECT_CLASS_NAME}
                        onChange={(e) => setSpouseGender(e.target.value as Gender)}
                      >
                        <option value="MALE">Nam</option>
                        <option value="FEMALE">Nữ</option>
                        <option value="OTHER">Khác</option>
                        <option value="UNKNOWN">Chưa rõ</option>
                      </select>
                    </FormField>
                    <FormField htmlFor="m-spouse-byear" label="Năm sinh (tùy chọn)">
                      <Input
                        type="number"
                        id="m-spouse-byear"
                        value={spouseBirthYear}
                        placeholder="Ví dụ: 1965"
                        onChange={(e) => setSpouseBirthYear(e.target.value)}
                      />
                    </FormField>
                  </div>
                </>
              )}
              <FormField htmlFor="m-status" label="Tình trạng hôn nhân">
                <select
                  id="m-status"
                  value={marriageStatus}
                  className={SELECT_CLASS_NAME}
                  onChange={(e) => setMarriageStatus(e.target.value as MarriageStatus)}
                >
                  {Object.entries(MARRIAGE_STATUS_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </FormField>
              <div className="grid gap-3 sm:grid-cols-3">
                <FormField htmlFor="m-order" label="Thứ tự đời vợ/chồng">
                  <Input
                    min={1}
                    id="m-order"
                    type="number"
                    value={marriageOrder}
                    onChange={(e) => setMarriageOrder(e.target.value)}
                  />
                </FormField>
                <FormField htmlFor="m-start" label="Năm kết hôn">
                  <Input
                    id="m-start"
                    type="number"
                    value={marriageStartYear}
                    onChange={(e) => setMarriageStartYear(e.target.value)}
                  />
                </FormField>
                <FormField htmlFor="m-end" label="Năm kết thúc">
                  <Input
                    id="m-end"
                    type="number"
                    value={marriageEndYear}
                    onChange={(e) => setMarriageEndYear(e.target.value)}
                  />
                </FormField>
              </div>
              <FormField htmlFor="m-notes" label="Ghi chú hôn nhân">
                <Textarea
                  rows={2}
                  id="m-notes"
                  value={marriageNotes}
                  onChange={(e) => setMarriageNotes(e.target.value)}
                />
              </FormField>
              {!isAdmin && (
                <FormField htmlFor="m-reason" label="Lý do đề xuất">
                  <Textarea
                    rows={2}
                    id="m-reason"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  />
                </FormField>
              )}
            </div>
            <SheetFooter className="border-t px-5 py-3">
              <Button type="button" variant="outline" onClick={() => setMode('view')}>
                Hủy
              </Button>
              <Button
                type="submit"
                disabled={(mode === 'add-marriage' && !spouseName.trim()) || saveMarriageMutation.isPending}
              >
                {saveMarriageMutation.isPending
                  ? 'Đang lưu...'
                  : isAdmin
                    ? 'Lưu hôn nhân'
                    : 'Gửi đề xuất'}
              </Button>
            </SheetFooter>
          </form>
        ) : mode === 'add-parent-child' || mode === 'edit-parent-child' ? (
          <form
            className="flex min-h-0 flex-1 flex-col"
            onSubmit={(e) => {
              e.preventDefault();
              if (mode === 'add-parent-child' && !newRelPersonName.trim()) return;
              saveParentChildMutation.mutate();
            }}
          >
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
              {mode === 'add-parent-child' && (
                <>
                  <FormField htmlFor="pc-dir" label="Vai trò của người hiện tại">
                    <select
                      id="pc-dir"
                      value={relDirection}
                      className={SELECT_CLASS_NAME}
                      onChange={(e) => setRelDirection(e.target.value as 'CHILD' | 'PARENT')}
                    >
                      <option value="CHILD">{displayName} là CHA/MẸ của người được thêm</option>
                      <option value="PARENT">{displayName} là CON của người được thêm</option>
                    </select>
                  </FormField>
                  <FormField
                    required
                    htmlFor="pc-target-name"
                    label={relDirection === 'CHILD' ? 'Họ và tên người Con' : 'Họ và tên Cha/Mẹ'}
                  >
                    <Input
                      required
                      id="pc-target-name"
                      value={newRelPersonName}
                      placeholder="Nhập họ và tên..."
                      onChange={(e) => setNewRelPersonName(e.target.value)}
                    />
                  </FormField>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <FormField htmlFor="pc-target-gender" label="Giới tính">
                      <select
                        id="pc-target-gender"
                        value={newRelGender}
                        className={SELECT_CLASS_NAME}
                        onChange={(e) => setNewRelGender(e.target.value as Gender)}
                      >
                        <option value="MALE">Nam</option>
                        <option value="FEMALE">Nữ</option>
                        <option value="OTHER">Khác</option>
                        <option value="UNKNOWN">Chưa rõ</option>
                      </select>
                    </FormField>
                    <FormField htmlFor="pc-target-byear" label="Năm sinh (tùy chọn)">
                      <Input
                        type="number"
                        id="pc-target-byear"
                        value={newRelBirthYear}
                        placeholder="Ví dụ: 1995"
                        onChange={(e) => setNewRelBirthYear(e.target.value)}
                      />
                    </FormField>
                  </div>
                </>
              )}
              <FormField htmlFor="pc-type" label="Loại quan hệ huyết thống">
                <select
                  id="pc-type"
                  value={relType}
                  className={SELECT_CLASS_NAME}
                  onChange={(e) => setRelType(e.target.value as ParentChildType)}
                >
                  {Object.entries(PARENT_CHILD_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </FormField>
              {data.marriages.length > 0 && (
                <FormField htmlFor="pc-marriage" label="Thuộc cuộc hôn nhân (tùy chọn)">
                  <select
                    id="pc-marriage"
                    value={relMarriageId}
                    className={SELECT_CLASS_NAME}
                    onChange={(e) => setRelMarriageId(e.target.value)}
                  >
                    <option value="">-- Không gắn cuộc hôn nhân cụ thể --</option>
                    {data.marriages.map((m) => (
                      <option key={m.id} value={m.id}>
                        Với {m.spouse.fullName}
                      </option>
                    ))}
                  </select>
                </FormField>
              )}
              <FormField htmlFor="pc-order" label="Thứ tự sinh (con thứ)">
                <Input
                  min={1}
                  id="pc-order"
                  type="number"
                  value={relBirthOrder}
                  onChange={(e) => setRelBirthOrder(e.target.value)}
                />
              </FormField>
              <FormField label="Ghi chú" htmlFor="pc-notes">
                <Textarea
                  rows={2}
                  id="pc-notes"
                  value={relNotes}
                  onChange={(e) => setRelNotes(e.target.value)}
                />
              </FormField>
              {!isAdmin && (
                <FormField htmlFor="pc-reason" label="Lý do đề xuất">
                  <Textarea
                    rows={2}
                    id="pc-reason"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  />
                </FormField>
              )}
            </div>
            <SheetFooter className="border-t px-5 py-3">
              <Button type="button" variant="outline" onClick={() => setMode('view')}>
                Hủy
              </Button>
              <Button
                type="submit"
                disabled={
                  (mode === 'add-parent-child' && !newRelPersonName.trim()) ||
                  saveParentChildMutation.isPending
                }
              >
                {saveParentChildMutation.isPending
                  ? 'Đang lưu...'
                  : isAdmin
                    ? 'Lưu quan hệ'
                    : 'Gửi đề xuất'}
              </Button>
            </SheetFooter>
          </form>
        ) : (
          <>
            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-4 text-sm">
              {/* Basic info */}
              <div className="grid grid-cols-2 gap-3 rounded-lg border p-3.5 text-xs">
                <div>
                  <span className="text-muted-foreground block">Giới tính</span>
                  <span className="font-medium">{getGenderLabel(data.person.gender)}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block">Tình trạng</span>
                  <span className="font-medium">
                    {getLivingStatusLabel(data.person.livingStatus)}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block">Năm sinh</span>
                  <span className="font-medium">
                    {data.person.birthYear
                      ? `${data.person.birthYear} (${getCalendarLabel(data.person.birthCalendar ?? 'SOLAR')})`
                      : 'Chưa rõ'}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block">Năm mất</span>
                  <span className="font-medium">
                    {data.person.deathYear ? data.person.deathYear : '—'}
                  </span>
                </div>
                {data.person.hometown && (
                  <div className="col-span-2">
                    <span className="text-muted-foreground block">Quê quán</span>
                    <span className="font-medium">{data.person.hometown}</span>
                  </div>
                )}
                {data.person.occupation && (
                  <div className="col-span-2">
                    <span className="text-muted-foreground block">Nghề nghiệp / Học vị</span>
                    <span className="font-medium">{data.person.occupation}</span>
                  </div>
                )}
                {data.person.biography && (
                  <div className="col-span-2">
                    <span className="text-muted-foreground block">Tiểu sử</span>
                    <p className="mt-0.5 leading-relaxed">{data.person.biography}</p>
                  </div>
                )}
                {data.person.notes && (
                  <div className="col-span-2">
                    <span className="text-muted-foreground block">Ghi chú</span>
                    <p className="mt-0.5 leading-relaxed">{data.person.notes}</p>
                  </div>
                )}
              </div>

              {/* Marriages */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="flex items-center gap-1.5 text-sm font-semibold">
                    <Heart className="size-4 text-rose-500" />
                    Hôn nhân ({data.marriages.length})
                  </h4>
                  <Button size="sm" variant="outline" onClick={startAddMarriage}>
                    <Plus className="size-3.5" />
                    {actionPrefix}Thêm hôn nhân
                  </Button>
                </div>
                {data.marriages.length === 0 ? (
                  <p className="text-muted-foreground text-xs">Chưa ghi nhận quan hệ hôn nhân.</p>
                ) : (
                  <div className="space-y-2">
                    {data.marriages.map((m) => (
                      <div
                        key={m.id}
                        className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs"
                      >
                        <button
                          type="button"
                          onClick={() => onSelectPerson?.(m.spouse.id)}
                          className="min-w-0 flex-1 text-left hover:underline"
                        >
                          <div className="truncate font-medium">{m.spouse.fullName}</div>
                          <div className="text-muted-foreground">
                            {getMarriageStatusLabel(m.status)}
                            {m.startYear ? ` • ${m.startYear}` : ''}
                            {m.childrenCount > 0 ? ` • ${m.childrenCount} con` : ''}
                          </div>
                        </button>
                        <Button size="sm" variant="ghost" onClick={() => startEditMarriage(m)}>
                          <Edit3 className="size-3.5" />
                          {actionPrefix}Sửa
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Bloodline relationships (Parents & Children) */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="flex items-center gap-1.5 text-sm font-semibold">
                    <GitFork className="text-primary size-4" />
                    Quan hệ huyết thống
                  </h4>
                  <Button size="sm" variant="outline" onClick={startAddParentChild}>
                    <Plus className="size-3.5" />
                    {actionPrefix}Thêm huyết thống
                  </Button>
                </div>

                {data.parents.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="text-muted-foreground text-xs font-medium">Cha / Mẹ</span>
                    {data.parents.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs"
                      >
                        <button
                          type="button"
                          onClick={() => onSelectPerson?.(p.parent.id)}
                          className="min-w-0 flex-1 text-left hover:underline"
                        >
                          <span className="font-medium">{p.parent.fullName}</span>{' '}
                          <Badge variant="secondary" className="ml-1 text-[10px]">
                            {getParentChildLabel(p.relationType)}
                          </Badge>
                        </button>
                        <Button size="sm" variant="ghost" onClick={() => startEditParentChild(p)}>
                          <Edit3 className="size-3.5" />
                          {actionPrefix}Sửa
                        </Button>
                      </div>
                    ))}
                  </div>
                )}

                {data.children.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="text-muted-foreground flex items-center gap-1 text-xs font-medium">
                      <Users className="size-3.5" /> Con ({data.children.length})
                    </span>
                    {data.children.map((c) => (
                      <div
                        key={c.id}
                        className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs"
                      >
                        <button
                          type="button"
                          onClick={() => onSelectPerson?.(c.child.id)}
                          className="min-w-0 flex-1 text-left hover:underline"
                        >
                          <span className="font-medium">{c.child.fullName}</span>{' '}
                          <Badge variant="secondary" className="ml-1 text-[10px]">
                            {getParentChildLabel(c.relationType)}
                          </Badge>
                        </button>
                        <Button size="sm" variant="ghost" onClick={() => startEditParentChild(c)}>
                          <Edit3 className="size-3.5" />
                          {actionPrefix}Sửa
                        </Button>
                      </div>
                    ))}
                  </div>
                )}

                {data.parents.length === 0 && data.children.length === 0 && (
                  <p className="text-muted-foreground text-xs">
                    Chưa ghi nhận quan hệ cha/mẹ – con.
                  </p>
                )}
              </div>
            </div>

            <SheetFooter className="flex-row flex-wrap items-center justify-between gap-2 border-t px-5 py-3">
              {isAdmin ? (
                <>
                  <ConfirmActionButton
                    label="Gỡ khỏi sổ"
                    variant="destructive"
                    confirmLabel="Gỡ khỏi sổ"
                    icon={<Trash2 className="size-4" />}
                    onConfirm={() => removeMutation.mutate()}
                    title={`Gỡ "${displayName}" khỏi sổ gia phả?`}
                    description="Các quan hệ huyết thống và hôn nhân gắn với người này trong gia phả cũng sẽ được gỡ bỏ an toàn."
                  />
                  <Button size="sm" onClick={startEditPerson}>
                    <Edit3 className="size-4" />
                    Chỉnh sửa
                  </Button>
                </>
              ) : (
                <Button size="sm" className="ml-auto" onClick={startEditPerson}>
                  <Send className="size-4" />
                  Đề xuất chỉnh sửa thông tin
                </Button>
              )}
            </SheetFooter>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
