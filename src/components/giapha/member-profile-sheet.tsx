import Link from 'next/link';
import { toast } from 'sonner';
import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { User, Edit3, Heart, Scale, Users, Trash2, GitFork } from 'lucide-react';

import {
  getGenealogyPerson,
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
  getLivingStatusLabel,
  getVerificationLabel,
  getMarriageStatusLabel,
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
import type { Gender, BranchItem, LivingStatus } from '@/types/giapha';

interface MemberProfileSheetProps {
  canDelete?: boolean;
  genealogyId: string;
  onClose: () => void;
  branches: BranchItem[];
  personId: null | string;
  onSelectPerson?: (personId: string) => void;
}

export function MemberProfileSheet({
  onClose,
  branches,
  personId,
  genealogyId,
  onSelectPerson,
  canDelete = false,
}: MemberProfileSheetProps) {
  const queryClient = useQueryClient();

  const [notes, setNotes] = useState('');
  const [branchId, setBranchId] = useState('');
  // Edit form state
  const [fullName, setFullName] = useState('');
  const [hometown, setHometown] = useState('');
  const [editing, setEditing] = useState(false);
  const [biography, setBiography] = useState('');
  const [birthYear, setBirthYear] = useState('');
  const [deathYear, setDeathYear] = useState('');
  const [birthPlace, setBirthPlace] = useState('');
  const [branchRole, setBranchRole] = useState('');
  const [commonName, setCommonName] = useState('');
  const [occupation, setOccupation] = useState('');
  const [burialPlace, setBurialPlace] = useState('');
  const [courtesyName, setCourtesyName] = useState('');
  const [gender, setGender] = useState<Gender>('UNKNOWN');
  const [generationIndex, setGenerationIndex] = useState('');
  const [historicalNotes, setHistoricalNotes] = useState('');
  const [birthOrderInFamily, setBirthOrderInFamily] = useState('');
  const [livingStatus, setLivingStatus] = useState<LivingStatus>('UNKNOWN');

  useEffect(() => {
    setEditing(false);
  }, [personId]);

  const query = useQuery({
    enabled: Boolean(genealogyId && personId),
    queryKey: ['genealogy-person', genealogyId, personId],
    queryFn: () => getGenealogyPerson(genealogyId, personId!),
  });

  const data = query.data;

  const startEdit = () => {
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
    setBranchId(data.branchId ?? '');
    setBranchRole(data.branchRole ?? '');
    setGenerationIndex(
      data.generationIndex !== null && data.generationIndex !== undefined
        ? String(data.generationIndex)
        : '',
    );
    setBirthOrderInFamily(
      data.birthOrderInFamily !== null && data.birthOrderInFamily !== undefined
        ? String(data.birthOrderInFamily)
        : '',
    );
    setEditing(true);
  };

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['genealogy', genealogyId] });
    void queryClient.invalidateQueries({ queryKey: ['genealogy-persons', genealogyId] });
    void queryClient.invalidateQueries({ queryKey: ['genealogy-person', genealogyId, personId] });
    void queryClient.invalidateQueries({ queryKey: ['tree', genealogyId] });
  };

  const updateMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể cập nhật hồ sơ tộc nhân.')),
    mutationFn: () =>
      updateGenealogyPerson(genealogyId, personId!, {
        gender,
        livingStatus,
        fullName: fullName.trim(),
        branchId: branchId || null,
        notes: notes.trim() || undefined,
        hometown: hometown.trim() || undefined,
        biography: biography.trim() || undefined,
        birthPlace: birthPlace.trim() || undefined,
        branchRole: branchRole.trim() || undefined,
        commonName: commonName.trim() || undefined,
        occupation: occupation.trim() || undefined,
        burialPlace: burialPlace.trim() || undefined,
        courtesyName: courtesyName.trim() || undefined,
        birthYear: birthYear ? Number(birthYear) : undefined,
        deathYear: deathYear ? Number(deathYear) : undefined,
        historicalNotes: historicalNotes.trim() || undefined,
        generationIndex: generationIndex ? Number(generationIndex) : undefined,
        birthOrderInFamily: birthOrderInFamily ? Number(birthOrderInFamily) : undefined,
      }),
    onSuccess: () => {
      toast.success('Đã cập nhật hồ sơ tộc nhân');
      setEditing(false);
      invalidate();
    },
  });

  const removeMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể gỡ tộc nhân khỏi sổ gia phả.')),
    mutationFn: () => removeGenealogyPerson(genealogyId, personId!),
    onSuccess: () => {
      toast.success('Đã gỡ tộc nhân khỏi sổ gia phả');
      invalidate();
      onClose();
    },
  });

  const displayName = data ? data.localName || data.person.fullName : 'Hồ sơ tộc nhân';

  return (
    <Sheet open={Boolean(personId)} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-xl">
        <SheetHeader className="border-b px-5 py-4 pr-10">
          <SheetTitle className="flex items-center gap-2 text-base font-semibold">
            <User className="text-primary size-4" />
            {editing ? `Chỉnh sửa — ${displayName}` : displayName}
          </SheetTitle>
          <SheetDescription className="text-xs sm:text-sm">
            {data
              ? [
                  data.generationIndex ? `Đời thứ ${data.generationIndex}` : 'Chưa ghi đời',
                  data.branch?.name,
                  data.isPrimaryAncestor ? 'Thủy Tổ gốc' : !data.isPatrilineal ? 'Dâu / Rể' : null,
                ]
                  .filter(Boolean)
                  .join(' • ')
              : 'Đang tải thông tin tộc nhân...'}
          </SheetDescription>
        </SheetHeader>

        {query.isLoading ? (
          <div className="text-muted-foreground flex flex-1 items-center justify-center p-6 text-sm">
            Đang mở hồ sơ tộc nhân...
          </div>
        ) : query.isError || !data ? (
          <div className="text-muted-foreground flex flex-1 items-center justify-center p-6 text-center text-sm">
            {toFriendlyVietnameseError(query.error, 'Không thể tải hồ sơ tộc nhân này.')}
          </div>
        ) : editing ? (
          <form
            className="flex min-h-0 flex-1 flex-col"
            onSubmit={(e) => {
              e.preventDefault();
              if (!fullName.trim()) return;
              updateMutation.mutate();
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
                    <option value="UNKNOWN">Chưa rõ</option>
                    <option value="ALIVE">Còn sống</option>
                    <option value="DECEASED">Đã mất</option>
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

              <div className="grid gap-3 sm:grid-cols-3">
                <FormField htmlFor="mp-branch" label="Chi / nhánh">
                  <select
                    id="mp-branch"
                    value={branchId}
                    className={SELECT_CLASS_NAME}
                    onChange={(e) => setBranchId(e.target.value)}
                  >
                    <option value="">Chưa phân chi</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </FormField>
                <FormField label="Đời thứ" htmlFor="mp-gen">
                  <Input
                    id="mp-gen"
                    type="number"
                    value={generationIndex}
                    onChange={(e) => setGenerationIndex(e.target.value)}
                  />
                </FormField>
                <FormField label="Con thứ" htmlFor="mp-order">
                  <Input
                    min={1}
                    id="mp-order"
                    type="number"
                    value={birthOrderInFamily}
                    onChange={(e) => setBirthOrderInFamily(e.target.value)}
                  />
                </FormField>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <FormField htmlFor="mp-role" label="Vai trò trong chi">
                  <Input
                    id="mp-role"
                    value={branchRole}
                    onChange={(e) => setBranchRole(e.target.value)}
                  />
                </FormField>
                <FormField htmlFor="mp-occ" label="Nghề nghiệp / Chức vụ">
                  <Input
                    id="mp-occ"
                    value={occupation}
                    onChange={(e) => setOccupation(e.target.value)}
                  />
                </FormField>
                <FormField label="Quê quán" htmlFor="mp-home">
                  <Input
                    id="mp-home"
                    value={hometown}
                    onChange={(e) => setHometown(e.target.value)}
                  />
                </FormField>
                <FormField label="Nơi sinh" htmlFor="mp-bplace">
                  <Input
                    id="mp-bplace"
                    value={birthPlace}
                    onChange={(e) => setBirthPlace(e.target.value)}
                  />
                </FormField>
              </div>

              <FormField htmlFor="mp-burial" label="Nơi an táng / Mộ phần">
                <Input
                  id="mp-burial"
                  value={burialPlace}
                  onChange={(e) => setBurialPlace(e.target.value)}
                />
              </FormField>

              <FormField label="Tiểu sử" htmlFor="mp-bio">
                <Textarea
                  rows={3}
                  id="mp-bio"
                  value={biography}
                  onChange={(e) => setBiography(e.target.value)}
                />
              </FormField>

              <FormField htmlFor="mp-hist" label="Công trạng & Ghi chép lịch sử">
                <Textarea
                  rows={2}
                  id="mp-hist"
                  value={historicalNotes}
                  onChange={(e) => setHistoricalNotes(e.target.value)}
                />
              </FormField>

              <FormField htmlFor="mp-notes" label="Ghi chú thêm">
                <Textarea
                  rows={2}
                  id="mp-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </FormField>
            </div>

            <SheetFooter className="flex-row justify-end gap-2 border-t px-5 py-3.5">
              <Button type="button" variant="outline" onClick={() => setEditing(false)}>
                Hủy bỏ
              </Button>
              <Button type="submit" disabled={!fullName.trim() || updateMutation.isPending}>
                {updateMutation.isPending ? 'Đang lưu...' : 'Lưu thay đổi'}
              </Button>
            </SheetFooter>
          </form>
        ) : (
          <>
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4 text-sm">
              <div className="flex flex-wrap gap-1.5">
                <Badge variant="secondary">{getGenderLabel(data.person.gender)}</Badge>
                <Badge variant="secondary">{getLivingStatusLabel(data.person.livingStatus)}</Badge>
                <Badge variant="outline">{getVerificationLabel(data.verificationStatus)}</Badge>
                {data.branch && (
                  <Badge variant="outline">
                    <GitFork className="mr-1 size-3" />
                    {data.branch.name}
                  </Badge>
                )}
              </div>

              <div className="bg-muted/35 grid gap-2.5 rounded-xl border p-3.5 sm:grid-cols-2">
                <div>
                  <span className="text-muted-foreground block text-xs">Ngày / Năm sinh</span>
                  <strong>
                    {data.person.birthDateText || data.person.birthYear || 'Chưa rõ'}
                  </strong>{' '}
                  <span className="text-muted-foreground text-xs">
                    ({getCalendarLabel(data.person.birthCalendar)})
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block text-xs">Ngày / Năm mất</span>
                  <strong>
                    {data.person.deathDateText ||
                      data.person.deathYear ||
                      (data.person.livingStatus === 'ALIVE' ? 'Còn sống' : 'Chưa rõ')}
                  </strong>
                </div>
                <div>
                  <span className="text-muted-foreground block text-xs">Quê quán</span>
                  <span>{data.person.hometown || 'Chưa ghi nhận'}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block text-xs">Nghề nghiệp</span>
                  <span>{data.person.occupation || 'Chưa ghi nhận'}</span>
                </div>
                {data.person.burialPlace && (
                  <div className="sm:col-span-2">
                    <span className="text-muted-foreground block text-xs">Nơi an táng</span>
                    <span>{data.person.burialPlace}</span>
                  </div>
                )}
              </div>

              {data.person.biography && (
                <div className="space-y-1">
                  <div className="font-semibold">Tiểu sử</div>
                  <p className="text-muted-foreground leading-relaxed whitespace-pre-line">
                    {data.person.biography}
                  </p>
                </div>
              )}

              {data.person.historicalNotes && (
                <div className="space-y-1">
                  <div className="font-semibold">Công trạng & Ghi chép lịch sử</div>
                  <p className="text-muted-foreground leading-relaxed whitespace-pre-line">
                    {data.person.historicalNotes}
                  </p>
                </div>
              )}

              {/* Quan hệ gia đình */}
              <div className="space-y-3 border-t pt-3.5">
                <div className="space-y-1.5">
                  <h4 className="text-muted-foreground flex items-center gap-1.5 text-xs font-semibold tracking-wide uppercase">
                    <Users className="size-3.5" />
                    Cha & Mẹ ({data.parents.length})
                  </h4>
                  {data.parents.length === 0 ? (
                    <p className="text-muted-foreground text-xs">Chưa ghi nhận cha mẹ.</p>
                  ) : (
                    <div className="grid gap-1.5">
                      {data.parents.map((rel) => (
                        <button
                          key={rel.id}
                          type="button"
                          onClick={() => onSelectPerson?.(rel.parent.id)}
                          className="hover:bg-accent/60 flex items-center justify-between rounded-lg border px-3 py-2 text-left transition-colors"
                        >
                          <span className="font-medium">{rel.parent.fullName}</span>
                          <span className="text-muted-foreground text-xs">
                            {getParentChildLabel(rel.relationType)}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <h4 className="text-muted-foreground flex items-center gap-1.5 text-xs font-semibold tracking-wide uppercase">
                    <Heart className="size-3.5 text-rose-500" />
                    Vợ / Chồng ({data.marriages.length})
                  </h4>
                  {data.marriages.length === 0 ? (
                    <p className="text-muted-foreground text-xs">Chưa ghi nhận hôn nhân.</p>
                  ) : (
                    <div className="grid gap-1.5">
                      {data.marriages.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => onSelectPerson?.(m.spouse.id)}
                          className="hover:bg-accent/60 flex items-center justify-between rounded-lg border px-3 py-2 text-left transition-colors"
                        >
                          <span className="font-medium">
                            {m.marriageOrder ? `Đời #${m.marriageOrder}: ` : ''}
                            {m.spouse.fullName}
                          </span>
                          <span className="text-muted-foreground text-xs">
                            {getMarriageStatusLabel(m.status)}
                            {m.childrenCount > 0 ? ` • ${m.childrenCount} con` : ''}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <h4 className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
                    Các con ({data.children.length})
                  </h4>
                  {data.children.length === 0 ? (
                    <p className="text-muted-foreground text-xs">Chưa ghi nhận con cái.</p>
                  ) : (
                    <div className="grid gap-1.5">
                      {data.children.map((rel) => (
                        <button
                          key={rel.id}
                          type="button"
                          onClick={() => onSelectPerson?.(rel.child.id)}
                          className="hover:bg-accent/60 flex items-center justify-between rounded-lg border px-3 py-2 text-left transition-colors"
                        >
                          <span className="font-medium">{rel.child.fullName}</span>
                          <span className="text-muted-foreground text-xs">
                            {getGenderLabel(rel.child.gender)}
                            {rel.birthOrder ? ` • Con ${rel.birthOrder}` : ''}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <SheetFooter className="flex-row flex-wrap justify-between gap-2 border-t px-5 py-3.5">
              <div className="flex gap-2">
                {canDelete && (
                  <ConfirmActionButton
                    label="Gỡ khỏi sổ"
                    confirmLabel="Đồng ý gỡ"
                    icon={<Trash2 className="size-3.5" />}
                    onConfirm={() => removeMutation.mutate()}
                    title={`Gỡ "${displayName}" khỏi sổ gia phả?`}
                    description="Tộc nhân này sẽ bị gỡ khỏi danh sách và cây gia phả của sổ này."
                  />
                )}
              </div>
              <div className="flex gap-2">
                <Button asChild size="sm" variant="outline">
                  <Link href={`/kinship?genealogyId=${genealogyId}&personAId=${data.personId}`}>
                    <Scale className="size-3.5" />
                    Tra vai vế
                  </Link>
                </Button>
                {data.canEdit && (
                  <Button size="sm" onClick={startEdit}>
                    <Edit3 className="size-3.5" />
                    Chỉnh sửa
                  </Button>
                )}
              </div>
            </SheetFooter>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
