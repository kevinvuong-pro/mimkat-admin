'use client';

import { toast } from 'sonner';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Send, User, Edit3, Heart, Users, Trash2 } from 'lucide-react';

import type {
  PersonItem,
  ParentChildType,
  PersonDetailItem,
  CreateMarriagePayload,
  UpdateMarriagePayload,
  CreateParentChildPayload,
  UpdateParentChildPayload,
  UpdateGenealogyMemberPayload,
} from '@/types/giapha';
import {
  createMarriage,
  deleteMarriage,
  updateMarriage,
  createParentChild,
  deleteParentChild,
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
  getLivingStatusLabel,
  getMarriageStatusLabel,
  toFriendlyVietnameseError,
} from '@/lib/giapha/vn-labels';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  MarriageForm,
  MemberEditForm,
  ParentChildForm,
} from '@/components/giapha/member-profile-forms';
import { ConfirmActionButton } from '@/components/giapha/giapha-shared';

type SheetMode =
  | 'view'
  | 'add-child'
  | 'add-parent'
  | 'edit-person'
  | 'add-marriage'
  | 'edit-marriage'
  | 'edit-parent-child';

interface MemberProfileSheetProps {
  isAdmin: boolean;
  genealogyId: string;
  onClose: () => void;
  roster: PersonItem[];
  personId: null | string;
  onSelectPerson?: (personId: string) => void;
}

function getApiErrorStatus(err: unknown): number | undefined {
  if (!err || typeof err !== 'object') return undefined;
  const e = err as { status?: number; statusCode?: number; response?: { status?: number } };
  return e.statusCode ?? e.status ?? e.response?.status;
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

  const [editingRel, setEditingRel] = useState<
    | undefined
    | {
        id: string;
        notes?: null | string;
        birthOrder?: null | number;
        marriageId?: null | string;
        relationType: ParentChildType;
      }
  >();
  const [mode, setMode] = useState<SheetMode>('view');
  const [prevPersonId, setPrevPersonId] = useState<null | string>(personId);
  const [duplicateWarning, setDuplicateWarning] = useState<null | string>(null);
  const [editingMarriage, setEditingMarriage] = useState<
    undefined | PersonDetailItem['marriages'][number]
  >();

  if (prevPersonId !== personId) {
    setPrevPersonId(personId);
    setMode('view');
    setEditingMarriage(undefined);
    setEditingRel(undefined);
    setDuplicateWarning(null);
  }

  const switchMode = (nextMode: SheetMode) => {
    setDuplicateWarning(null);
    setMode(nextMode);
  };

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

  const savePersonMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể lưu thông tin thành viên.')),
    mutationFn: async ({
      reason,
      payload,
    }: {
      reason: string;
      payload: Record<string, unknown>;
    }) => {
      if (isAdmin) {
        return updateGenealogyPerson(
          genealogyId,
          personId!,
          payload as UpdateGenealogyMemberPayload,
        );
      }
      return createApprovalRequest({
        reason,
        genealogyId,
        entityId: personId!,
        actionType: 'UPDATE',
        entityType: 'Person',
        proposedData: payload,
      });
    },
    onSuccess: () => {
      toast.success(
        isAdmin
          ? 'Đã cập nhật thông tin thành viên'
          : 'Đã gửi đề xuất chỉnh sửa để Quản trị viên phê duyệt',
      );
      switchMode('view');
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
    onError: (err: unknown) => {
      const msg = toFriendlyVietnameseError(err, 'Không thể lưu quan hệ hôn nhân.');
      if (getApiErrorStatus(err) === 409) {
        setDuplicateWarning(msg);
      } else {
        toast.error(msg);
      }
    },
    mutationFn: async ({
      reason,
      payload,
    }: {
      reason: string;
      payload: Record<string, unknown>;
    }) => {
      if (mode === 'add-marriage') {
        if (isAdmin) {
          return createMarriage(genealogyId, payload as unknown as CreateMarriagePayload);
        }
        return createApprovalRequest({
          reason,
          genealogyId,
          actionType: 'CREATE',
          proposedData: payload,
          entityType: 'Marriage',
        });
      }
      if (isAdmin) {
        return updateMarriage(
          genealogyId,
          editingMarriage!.id,
          payload as unknown as UpdateMarriagePayload,
        );
      }
      return createApprovalRequest({
        reason,
        genealogyId,
        actionType: 'UPDATE',
        proposedData: payload,
        entityType: 'Marriage',
        entityId: editingMarriage!.id,
      });
    },
    onSuccess: () => {
      toast.success(
        isAdmin
          ? mode === 'add-marriage'
            ? 'Đã thêm vợ/chồng'
            : 'Đã cập nhật quan hệ hôn nhân'
          : 'Đã gửi đề xuất hôn nhân để Quản trị viên phê duyệt',
      );
      switchMode('view');
      invalidate();
    },
  });

  const deleteMarriageMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể xóa quan hệ hôn nhân.')),
    mutationFn: (marriageId: string) => deleteMarriage(genealogyId, marriageId),
    onSuccess: () => {
      toast.success('Đã xóa quan hệ hôn nhân');
      invalidate();
    },
  });

  const saveParentChildMutation = useMutation({
    onError: (err: unknown) => {
      const msg = toFriendlyVietnameseError(err, 'Không thể lưu quan hệ gia đình.');
      if (getApiErrorStatus(err) === 409) {
        setDuplicateWarning(msg);
      } else {
        toast.error(msg);
      }
    },
    mutationFn: async ({
      reason,
      payload,
    }: {
      reason: string;
      payload: Record<string, unknown>;
    }) => {
      if (mode === 'add-child' || mode === 'add-parent') {
        if (isAdmin) {
          return createParentChild(genealogyId, payload as unknown as CreateParentChildPayload);
        }
        return createApprovalRequest({
          reason,
          genealogyId,
          actionType: 'CREATE',
          proposedData: payload,
          entityType: 'ParentChildRelationship',
        });
      }
      if (isAdmin) {
        return updateParentChild(
          genealogyId,
          editingRel!.id,
          payload as unknown as UpdateParentChildPayload,
        );
      }
      return createApprovalRequest({
        reason,
        genealogyId,
        actionType: 'UPDATE',
        proposedData: payload,
        entityId: editingRel!.id,
        entityType: 'ParentChildRelationship',
      });
    },
    onSuccess: () => {
      toast.success(
        isAdmin
          ? mode === 'add-child'
            ? 'Đã thêm con'
            : mode === 'add-parent'
              ? 'Đã thêm cha/mẹ'
              : 'Đã cập nhật quan hệ'
          : 'Đã gửi đề xuất để Quản trị viên phê duyệt',
      );
      switchMode('view');
      invalidate();
    },
  });

  const deleteParentChildMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể xóa quan hệ.')),
    mutationFn: (relId: string) => deleteParentChild(genealogyId, relId),
    onSuccess: () => {
      toast.success('Đã xóa quan hệ');
      invalidate();
    },
  });

  const displayName = data ? data.fullName : 'Thông tin thành viên';
  const spouseSectionLabel =
    data?.gender === 'MALE' ? 'Vợ' : data?.gender === 'FEMALE' ? 'Chồng' : 'Vợ / Chồng';
  const spouseEmptyLabel =
    data?.gender === 'MALE'
      ? 'Chưa ghi nhận vợ.'
      : data?.gender === 'FEMALE'
        ? 'Chưa ghi nhận chồng.'
        : 'Chưa ghi nhận vợ / chồng.';
  const addLabel = isAdmin ? 'Thêm' : 'Đề xuất thêm';
  const editPrefix = isAdmin ? '' : 'Đề xuất ';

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
              ? data.isPrimaryAncestor
                ? 'Thủy Tổ gốc'
                : !data.isPatrilineal
                  ? 'Dâu / Rể'
                  : 'Thành viên họ nội'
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
          <MemberEditForm
            data={data}
            isAdmin={isAdmin}
            onCancel={() => switchMode('view')}
            isPending={savePersonMutation.isPending}
            onSubmit={(payload, reason) => savePersonMutation.mutate({ reason, payload })}
          />
        ) : mode === 'add-marriage' || mode === 'edit-marriage' ? (
          <MarriageForm
            person={data}
            isAdmin={isAdmin}
            onCancel={() => switchMode('view')}
            editingMarriage={editingMarriage}
            duplicateWarning={duplicateWarning}
            isPending={saveMarriageMutation.isPending}
            mode={mode === 'add-marriage' ? 'add' : 'edit'}
            onClearDuplicateWarning={() => setDuplicateWarning(null)}
            onSubmit={(payload, reason) => saveMarriageMutation.mutate({ reason, payload })}
          />
        ) : mode === 'add-child' || mode === 'add-parent' || mode === 'edit-parent-child' ? (
          <ParentChildForm
            person={data}
            roster={roster}
            isAdmin={isAdmin}
            editingRel={editingRel}
            onCancel={() => switchMode('view')}
            isPending={saveParentChildMutation.isPending}
            direction={mode === 'add-parent' ? 'PARENT' : 'CHILD'}
            mode={mode === 'edit-parent-child' ? 'edit' : 'add'}
            onSubmit={(payload, reason) => saveParentChildMutation.mutate({ reason, payload })}
          />
        ) : (
          <>
            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-4 text-sm">
              {/* Basic info */}
              <div className="grid grid-cols-2 gap-3 rounded-lg border p-3.5 text-xs">
                <div>
                  <span className="text-muted-foreground block">Giới tính</span>
                  <span className="font-medium">{getGenderLabel(data.gender)}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block">Tình trạng</span>
                  <span className="font-medium">{getLivingStatusLabel(data.livingStatus)}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block">Năm sinh</span>
                  <span className="font-medium">
                    {data.birthYear
                      ? `${data.birthYear} (${getCalendarLabel(data.birthCalendar ?? 'SOLAR')})`
                      : 'Chưa rõ'}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block">Năm mất</span>
                  <span className="font-medium">{data.deathYear ? data.deathYear : '—'}</span>
                </div>
                {data.commonName && (
                  <div>
                    <span className="text-muted-foreground block">Tên thường gọi</span>
                    <span className="font-medium">{data.commonName}</span>
                  </div>
                )}
                {data.courtesyName && (
                  <div>
                    <span className="text-muted-foreground block">Tên tự / Hiệu</span>
                    <span className="font-medium">{data.courtesyName}</span>
                  </div>
                )}
                {data.hometown && (
                  <div className="col-span-2">
                    <span className="text-muted-foreground block">Quê quán</span>
                    <span className="font-medium">{data.hometown}</span>
                  </div>
                )}
                {data.occupation && (
                  <div className="col-span-2">
                    <span className="text-muted-foreground block">Nghề nghiệp / Học vị</span>
                    <span className="font-medium">{data.occupation}</span>
                  </div>
                )}
                {data.biography && (
                  <div className="col-span-2">
                    <span className="text-muted-foreground block">Tiểu sử</span>
                    <p className="mt-0.5 leading-relaxed">{data.biography}</p>
                  </div>
                )}
                {data.notes && (
                  <div className="col-span-2">
                    <span className="text-muted-foreground block">Ghi chú</span>
                    <p className="mt-0.5 leading-relaxed">{data.notes}</p>
                  </div>
                )}
              </div>

              {/* Section 1: Vợ hoặc Chồng */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="flex items-center gap-1.5 text-sm font-semibold">
                    <Heart className="size-4 text-rose-500" />
                    {spouseSectionLabel} ({data.marriages.length})
                  </h4>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setEditingMarriage(undefined);
                      switchMode('add-marriage');
                    }}
                  >
                    <Plus className="size-3.5" />
                    {addLabel}
                  </Button>
                </div>
                {data.marriages.length === 0 ? (
                  <p className="text-muted-foreground text-xs">{spouseEmptyLabel}</p>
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
                        <div className="flex items-center gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setEditingMarriage(m);
                              switchMode('edit-marriage');
                            }}
                          >
                            <Edit3 className="size-3.5" />
                            {editPrefix}Sửa
                          </Button>
                          {isAdmin && (
                            <ConfirmActionButton
                              label=""
                              variant="ghost"
                              confirmLabel="Xóa"
                              title="Xóa quan hệ hôn nhân?"
                              icon={<Trash2 className="size-3.5" />}
                              onConfirm={() => deleteMarriageMutation.mutate(m.id)}
                              description="Liên kết hôn nhân sẽ bị gỡ bỏ (con cái vẫn được giữ nguyên)."
                            />
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Section 2: Cha / Mẹ */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="flex items-center gap-1.5 text-sm font-semibold">
                    <Users className="text-primary size-4" />
                    Cha / Mẹ ({data.parents.length})
                  </h4>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setEditingRel(undefined);
                      switchMode('add-parent');
                    }}
                  >
                    <Plus className="size-3.5" />
                    {addLabel}
                  </Button>
                </div>
                {data.parents.length === 0 ? (
                  <p className="text-muted-foreground text-xs">Chưa ghi nhận cha / mẹ.</p>
                ) : (
                  <div className="space-y-1.5">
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
                        <div className="flex items-center gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setEditingRel(p);
                              switchMode('edit-parent-child');
                            }}
                          >
                            <Edit3 className="size-3.5" />
                            {editPrefix}Sửa
                          </Button>
                          {isAdmin && (
                            <ConfirmActionButton
                              label=""
                              variant="ghost"
                              confirmLabel="Xóa"
                              title="Xóa quan hệ cha/mẹ – con?"
                              icon={<Trash2 className="size-3.5" />}
                              onConfirm={() => deleteParentChildMutation.mutate(p.id)}
                              description="Chỉ gỡ liên kết quan hệ, không xóa hồ sơ thành viên."
                            />
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Section 3: Con */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="flex items-center gap-1.5 text-sm font-semibold">
                    <Users className="text-primary size-4" />
                    Con ({data.children.length})
                  </h4>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setEditingRel(undefined);
                      switchMode('add-child');
                    }}
                  >
                    <Plus className="size-3.5" />
                    {addLabel}
                  </Button>
                </div>
                {data.children.length === 0 ? (
                  <p className="text-muted-foreground text-xs">Chưa ghi nhận người con.</p>
                ) : (
                  <div className="space-y-1.5">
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
                        <div className="flex items-center gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setEditingRel(c);
                              switchMode('edit-parent-child');
                            }}
                          >
                            <Edit3 className="size-3.5" />
                            {editPrefix}Sửa
                          </Button>
                          {isAdmin && (
                            <ConfirmActionButton
                              label=""
                              variant="ghost"
                              confirmLabel="Xóa"
                              title="Xóa quan hệ cha/mẹ – con?"
                              icon={<Trash2 className="size-3.5" />}
                              onConfirm={() => deleteParentChildMutation.mutate(c.id)}
                              description="Chỉ gỡ liên kết quan hệ, không xóa hồ sơ thành viên."
                            />
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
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
                  <Button size="sm" onClick={() => switchMode('edit-person')}>
                    <Edit3 className="size-4" />
                    Chỉnh sửa
                  </Button>
                </>
              ) : (
                <Button size="sm" className="ml-auto" onClick={() => switchMode('edit-person')}>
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
