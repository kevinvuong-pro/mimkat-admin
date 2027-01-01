'use client';

import {
  Sun,
  Lock,
  Moon,
  Edit3,
  Globe,
  Heart,
  Users,
  MapPin,
  Trash2,
  Loader2,
  Calendar,
  Download,
  FileText,
  UserPlus,
} from 'lucide-react';
import { toast } from 'sonner';
import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';

import {
  GENDER_LABELS,
  formatAgeLabel,
  formatFileSize,
  formatPartialDate,
  ACCESS_LEVEL_LABELS,
  PROPOSAL_TYPE_LABELS,
  MILESTONE_TYPE_LABELS,
  MARRIAGE_STATUS_LABELS,
  PROPOSAL_STATUS_LABELS,
  PARENT_CHILD_TYPE_LABELS,
} from './genealogy-labels';
import {
  deletePerson,
  removeMarriage,
  submitProposal,
  getPersonDetail,
  removeParentChild,
  downloadDocumentBlob,
} from '@/services/genealogy';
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
import { Badge } from '@/components/ui/badge';
import { PersonAvatar } from './person-avatar';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { downloadBlobAsFile } from '@/lib/download-blob';
import { getErrorMessage } from '@/lib/api/error-handler';
import { ErrorState } from '@/components/ui/state-display';
import { genealogyKeys } from '@/lib/genealogy/query-keys';
import type { MarriageItem, PersonRecord } from '@/types/genealogy';
import { Tabs, TabsList, TabsContent, TabsTrigger } from '@/components/ui/tabs';

interface PersonDetailSheetProps {
  open: boolean;
  isAdmin: boolean;
  genealogyId: string;
  onChanged: () => void;
  personId: null | string;
  onOpenChange: (open: boolean) => void;
  onDeleted?: (personId: string) => void;
  onEdit: (person: PersonRecord) => void;
  onSelectPerson: (personId: string) => void;
  onHighlightLineage?: (personId: string) => void;
  onAddChild: (personId: string, personName: string) => void;
  onAddParent: (personId: string, personName: string) => void;
  onAddSpouse: (personId: string, personName: string) => void;
  onEditSpouse?: (personId: string, personName: string, marriage: MarriageItem) => void;
}

type PendingRemoveAction =
  | { id: string; label: string; kind: 'marriage' }
  | { id: string; label: string; kind: 'child' | 'parent' };

export function PersonDetailSheet({
  open,
  onEdit,
  isAdmin,
  personId,
  onChanged,
  onDeleted,
  onAddChild,
  genealogyId,
  onAddParent,
  onAddSpouse,
  onEditSpouse,
  onOpenChange,
  onSelectPerson,
  onHighlightLineage,
}: PersonDetailSheetProps) {
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [downloadingDocId, setDownloadingDocId] = useState<null | string>(null);
  const [pendingRemove, setPendingRemove] = useState<null | PendingRemoveAction>(null);

  const detailQuery = useQuery({
    enabled: open && Boolean(personId),
    queryKey: genealogyKeys.person(genealogyId, personId),
    queryFn: () => getPersonDetail(genealogyId, personId!),
  });

  const deletePersonMutation = useMutation({
    onError: (err) => toast.error(getErrorMessage(err, 'Không thể xóa thành viên')),
    mutationFn: () => deletePerson(genealogyId, personId!),
    onSuccess: (res) => {
      toast.success(
        `Đã xóa thành viên (gỡ ${res.removedParentChildLinks} quan hệ cha mẹ-con, ${res.removedMarriageLinks} quan hệ hôn nhân).`,
      );
      setConfirmDeleteOpen(false);
      onOpenChange(false);
      if (personId) onDeleted?.(personId);
      onChanged();
    },
  });

  const person = detailQuery.data;

  const removeParentChildMutation = useMutation({
    onError: (err) => toast.error(getErrorMessage(err, 'Không thể gỡ quan hệ')),
    mutationFn: async ({
      kind,
      label,
      relId,
    }: {
      label: string;
      relId: string;
      kind: 'child' | 'parent';
    }): Promise<unknown> =>
      isAdmin
        ? removeParentChild(genealogyId, relId)
        : submitProposal(genealogyId, {
            targetEntityId: relId,
            payload: { relationshipId: relId },
            type: kind === 'parent' ? 'REMOVE_PARENT_RELATIONSHIP' : 'REMOVE_CHILD_RELATIONSHIP',
            title:
              kind === 'parent'
                ? `Đề xuất gỡ quan hệ bố/mẹ: ${label} – ${person?.fullName ?? ''}`
                : `Đề xuất gỡ quan hệ con: ${person?.fullName ?? ''} – ${label}`,
          }),
    onSuccess: () => {
      toast.success(isAdmin ? 'Đã gỡ quan hệ' : 'Đã gửi đề xuất gỡ quan hệ');
      setPendingRemove(null);
      void detailQuery.refetch();
      onChanged();
    },
  });

  const removeMarriageMutation = useMutation({
    onError: (err) => toast.error(getErrorMessage(err, 'Không thể xóa quan hệ hôn nhân')),
    mutationFn: async ({
      label,
      marriageId,
    }: {
      label: string;
      marriageId: string;
    }): Promise<unknown> =>
      isAdmin
        ? removeMarriage(genealogyId, marriageId)
        : submitProposal(genealogyId, {
            type: 'REMOVE_SPOUSE',
            payload: { marriageId },
            targetEntityId: marriageId,
            title: `Đề xuất xóa quan hệ hôn nhân: ${person?.fullName ?? ''} & ${label}`,
          }),
    onSuccess: () => {
      toast.success(isAdmin ? 'Đã xóa quan hệ hôn nhân' : 'Đã gửi đề xuất xóa quan hệ hôn nhân');
      setPendingRemove(null);
      void detailQuery.refetch();
      onChanged();
    },
  });

  const handleRequestRemove = (action: PendingRemoveAction) => {
    setPendingRemove(action);
  };

  const handleDownload = async (docId: string, fileName: string) => {
    if (downloadingDocId) return;
    setDownloadingDocId(docId);
    try {
      const blob = await downloadDocumentBlob(genealogyId, docId);
      downloadBlobAsFile(blob, fileName);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể tải tài liệu'));
    } finally {
      setDownloadingDocId(null);
    }
  };

  const isRemovingRel = removeParentChildMutation.isPending || removeMarriageMutation.isPending;

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          side="right"
          className="flex w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-lg"
        >
          <SheetHeader className="shrink-0 border-b px-4 py-4 pr-12 sm:px-6">
            {person ? (
              <div className="flex items-center gap-3.5">
                <PersonAvatar
                  size="lg"
                  avatar={person.avatar}
                  gender={person.gender}
                  name={person.fullName}
                  isDeceased={person.isDeceased}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <SheetTitle className="truncate text-base">{person.fullName}</SheetTitle>
                    {person.isDeceased ? (
                      <Badge variant="outline" className="text-[10px]">
                        Đã mất
                      </Badge>
                    ) : (
                      <Badge
                        variant="secondary"
                        className="bg-emerald-500/12 text-[10px] text-emerald-700 dark:text-emerald-300"
                      >
                        Còn sống
                      </Badge>
                    )}
                  </div>
                  <SheetDescription className="mt-0.5 text-xs sm:text-sm">
                    {GENDER_LABELS[person.gender]} • {formatAgeLabel(person.age, person.isDeceased)}
                  </SheetDescription>
                </div>
              </div>
            ) : (
              <>
                <SheetTitle className="text-base">Chi tiết thành viên</SheetTitle>
                <SheetDescription className="text-xs sm:text-sm">
                  Đang tải hồ sơ thành viên...
                </SheetDescription>
              </>
            )}
          </SheetHeader>

          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
            {detailQuery.isLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-28 w-full rounded-xl" />
                <Skeleton className="h-24 w-full rounded-xl" />
              </div>
            ) : detailQuery.isError || !person ? (
              <ErrorState
                retryLabel="Thử lại"
                onRetry={() => void detailQuery.refetch()}
                title="Không thể tải thông tin thành viên"
                description={getErrorMessage(
                  detailQuery.error,
                  'Vui lòng kiểm tra kết nối và thử lại.',
                )}
              />
            ) : (
              <Tabs className="space-y-4" defaultValue="overview">
                <TabsList className="grid w-full grid-cols-3">
                  <TabsTrigger value="overview">Tổng quan</TabsTrigger>
                  <TabsTrigger value="relations">
                    Quan hệ (
                    {person.parents.length + person.spouses.length + person.children.length})
                  </TabsTrigger>
                  <TabsTrigger value="records">
                    Tư liệu ({person.milestones.length + person.documents.length})
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="overview" className="space-y-4">
                  <div className="bg-surface-elevated grid grid-cols-2 gap-3 rounded-xl border p-4 text-sm">
                    <div className="space-y-0.5">
                      <p className="text-muted-foreground flex items-center gap-1 text-xs">
                        <Calendar className="size-3.5 shrink-0" />
                        Ngày sinh
                      </p>
                      {(person.birthYear || person.birthMonth || person.birthDay) &&
                      !(
                        person.birthIsLunar &&
                        !(person.birthLunarYear || person.birthLunarMonth || person.birthLunarDay)
                      ) ? (
                        <p className="flex items-center gap-1 font-medium tabular-nums">
                          <Sun className="size-3 shrink-0 text-amber-500" />
                          {formatPartialDate(person.birthYear, person.birthMonth, person.birthDay)}
                        </p>
                      ) : null}
                      {person.birthLunarYear ||
                      person.birthLunarMonth ||
                      person.birthLunarDay ||
                      (person.birthIsLunar &&
                        (person.birthYear || person.birthMonth || person.birthDay)) ? (
                        <p className="text-muted-foreground flex items-center gap-1 text-xs tabular-nums">
                          <Moon className="size-3 shrink-0 text-indigo-400" />
                          {formatPartialDate(
                            person.birthLunarYear ??
                              (person.birthIsLunar ? person.birthYear : null),
                            person.birthLunarMonth ??
                              (person.birthIsLunar ? person.birthMonth : null),
                            person.birthLunarDay ?? (person.birthIsLunar ? person.birthDay : null),
                            true,
                          )}
                        </p>
                      ) : null}
                      {!(person.birthYear || person.birthMonth || person.birthDay) &&
                      !(person.birthLunarYear || person.birthLunarMonth || person.birthLunarDay) ? (
                        <p className="font-medium">Chưa rõ</p>
                      ) : null}
                    </div>
                    {person.isDeceased ? (
                      <div className="space-y-0.5">
                        <p className="text-muted-foreground flex items-center gap-1 text-xs">
                          <Calendar className="size-3.5 shrink-0" />
                          Ngày mất
                        </p>
                        {(person.deathYear || person.deathMonth || person.deathDay) &&
                        !(
                          person.deathIsLunar &&
                          !(person.deathLunarYear || person.deathLunarMonth || person.deathLunarDay)
                        ) ? (
                          <p className="flex items-center gap-1 font-medium tabular-nums">
                            <Sun className="size-3 shrink-0 text-amber-500" />
                            {formatPartialDate(
                              person.deathYear,
                              person.deathMonth,
                              person.deathDay,
                            )}
                          </p>
                        ) : null}
                        {person.deathLunarYear ||
                        person.deathLunarMonth ||
                        person.deathLunarDay ||
                        (person.deathIsLunar &&
                          (person.deathYear || person.deathMonth || person.deathDay)) ? (
                          <p className="text-muted-foreground flex items-center gap-1 text-xs tabular-nums">
                            <Moon className="size-3 shrink-0 text-indigo-400" />
                            {formatPartialDate(
                              person.deathLunarYear ??
                                (person.deathIsLunar ? person.deathYear : null),
                              person.deathLunarMonth ??
                                (person.deathIsLunar ? person.deathMonth : null),
                              person.deathLunarDay ??
                                (person.deathIsLunar ? person.deathDay : null),
                              true,
                            )}
                          </p>
                        ) : null}
                        {!(person.deathYear || person.deathMonth || person.deathDay) &&
                        !(
                          person.deathLunarYear ||
                          person.deathLunarMonth ||
                          person.deathLunarDay
                        ) ? (
                          <p className="font-medium">Chưa rõ</p>
                        ) : null}
                      </div>
                    ) : null}
                    <div className="space-y-0.5">
                      <p className="text-muted-foreground flex items-center gap-1 text-xs">
                        <MapPin className="size-3.5 shrink-0" />
                        Nơi sinh
                      </p>
                      <p>{person.birthPlace || 'Chưa cập nhật'}</p>
                    </div>
                    {person.isDeceased ? (
                      <div className="space-y-0.5">
                        <p className="text-muted-foreground flex items-center gap-1 text-xs">
                          <MapPin className="size-3.5 shrink-0" />
                          Nơi mất
                        </p>
                        <p>{person.deathPlace || 'Chưa cập nhật'}</p>
                      </div>
                    ) : null}
                  </div>

                  <div className="space-y-1.5">
                    <h4 className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
                      Tiểu sử
                    </h4>
                    <div className="rounded-xl border p-3.5 text-sm leading-relaxed">
                      {person.biography ? (
                        <p className="whitespace-pre-wrap">{person.biography}</p>
                      ) : (
                        <p className="text-muted-foreground text-xs italic">Chưa có tiểu sử.</p>
                      )}
                    </div>
                  </div>

                  {person.notes ? (
                    <div className="space-y-1.5">
                      <h4 className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
                        Ghi chú
                      </h4>
                      <div className="bg-muted/40 rounded-xl border p-3.5 text-sm whitespace-pre-wrap">
                        {person.notes}
                      </div>
                    </div>
                  ) : null}

                  {person.pendingProposals.length > 0 ? (
                    <div className="space-y-2">
                      <h4 className="text-xs font-semibold tracking-wide text-amber-700 uppercase dark:text-amber-400">
                        Đề xuất đang chờ duyệt ({person.pendingProposals.length})
                      </h4>
                      <div className="space-y-1.5">
                        {person.pendingProposals.map((pr) => (
                          <div
                            key={pr.id}
                            className="flex items-center justify-between gap-2 rounded-lg border border-amber-500/40 bg-amber-500/5 px-3 py-2 text-xs"
                          >
                            <span className="truncate font-medium">
                              {pr.title || PROPOSAL_TYPE_LABELS[pr.type]}
                            </span>
                            <Badge variant="outline" className="shrink-0 text-[10px]">
                              {PROPOSAL_STATUS_LABELS[pr.status]}
                            </Badge>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </TabsContent>

                <TabsContent value="relations" className="space-y-5">
                  {/* Parents */}
                  <section className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="flex items-center gap-1.5 text-sm font-semibold">
                        <Users className="size-4" /> Bố / Mẹ ({person.parents.length})
                      </h4>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs"
                        onClick={() => onAddParent(person.id, person.fullName)}
                      >
                        <UserPlus className="mr-1 size-3.5" />
                        {isAdmin ? 'Thêm' : 'Đề xuất'}
                      </Button>
                    </div>
                    {person.parents.length === 0 ? (
                      <p className="text-muted-foreground rounded-lg border border-dashed px-3 py-3 text-center text-xs">
                        Chưa xác định bố/mẹ.
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {person.parents.map((link) => (
                          <div
                            key={link.relationshipId}
                            className="hover:bg-accent/40 flex items-center justify-between rounded-xl border px-3 py-2.5 text-sm transition-colors"
                          >
                            <button
                              type="button"
                              onClick={() => onSelectPerson(link.person.id)}
                              className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                            >
                              <PersonAvatar
                                size="sm"
                                avatar={link.person.avatar}
                                gender={link.person.gender}
                                name={link.person.fullName}
                                isDeceased={link.person.isDeceased}
                              />
                              <span className="min-w-0">
                                <span className="hover:text-primary block truncate font-medium">
                                  {link.person.fullName}
                                </span>
                                <span className="text-muted-foreground text-[11px]">
                                  {PARENT_CHILD_TYPE_LABELS[link.type]}
                                </span>
                              </span>
                            </button>
                            <Button
                              size="icon"
                              variant="ghost"
                              disabled={isRemovingRel}
                              title={isAdmin ? 'Gỡ quan hệ' : 'Đề xuất gỡ'}
                              className="text-muted-foreground hover:text-destructive size-7"
                              aria-label={
                                isAdmin
                                  ? `Gỡ quan hệ với ${link.person.fullName}`
                                  : `Đề xuất gỡ quan hệ với ${link.person.fullName}`
                              }
                              onClick={() =>
                                handleRequestRemove({
                                  kind: 'parent',
                                  id: link.relationshipId,
                                  label: link.person.fullName,
                                })
                              }
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  {/* Spouses */}
                  <section className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="flex items-center gap-1.5 text-sm font-semibold">
                        <Heart className="size-4 text-rose-500" /> Vợ / Chồng (
                        {person.spouses.length})
                      </h4>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs"
                        onClick={() => onAddSpouse(person.id, person.fullName)}
                      >
                        <UserPlus className="mr-1 size-3.5" />
                        {isAdmin ? 'Thêm' : 'Đề xuất'}
                      </Button>
                    </div>
                    {person.spouses.length === 0 ? (
                      <p className="text-muted-foreground rounded-lg border border-dashed px-3 py-3 text-center text-xs">
                        Chưa có thông tin hôn nhân.
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {person.spouses.map((sp) => {
                          const spouseDisplay = sp.spouseName || 'Chưa rõ tên';
                          return (
                            <div
                              key={sp.id}
                              className="flex items-center justify-between rounded-xl border px-3 py-2.5 text-sm"
                            >
                              <div className="flex min-w-0 items-center gap-2.5">
                                <PersonAvatar
                                  size="sm"
                                  name={spouseDisplay}
                                  avatar={sp.spouseAvatar}
                                  gender={sp.spouseGender}
                                />
                                <div className="min-w-0">
                                  {sp.spousePersonId ? (
                                    <button
                                      type="button"
                                      onClick={() => onSelectPerson(sp.spousePersonId!)}
                                      className="hover:text-primary block truncate font-medium"
                                    >
                                      {spouseDisplay}
                                    </button>
                                  ) : (
                                    <p className="truncate font-medium">{spouseDisplay}</p>
                                  )}
                                  <p className="text-muted-foreground text-[11px]">
                                    {MARRIAGE_STATUS_LABELS[sp.status]}
                                    {!sp.spousePersonId ? ' • Ngoài cây' : ''}
                                    {sp.startYear || sp.endYear
                                      ? ` • ${sp.startYear ?? '?'}–${sp.endYear ?? 'nay'}`
                                      : ''}
                                  </p>
                                </div>
                              </div>
                              <div className="flex shrink-0 items-center gap-1">
                                {onEditSpouse ? (
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    className="text-muted-foreground size-7"
                                    aria-label={`Chỉnh sửa hôn nhân với ${spouseDisplay}`}
                                    onClick={() => onEditSpouse(person.id, person.fullName, sp)}
                                    title={isAdmin ? 'Chỉnh sửa hôn nhân' : 'Đề xuất sửa hôn nhân'}
                                  >
                                    <Edit3 className="size-3.5" />
                                  </Button>
                                ) : null}
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  disabled={isRemovingRel}
                                  title={isAdmin ? 'Xóa quan hệ' : 'Đề xuất xóa'}
                                  className="text-muted-foreground hover:text-destructive size-7"
                                  aria-label={
                                    isAdmin
                                      ? `Xóa quan hệ hôn nhân với ${spouseDisplay}`
                                      : `Đề xuất xóa quan hệ hôn nhân với ${spouseDisplay}`
                                  }
                                  onClick={() =>
                                    handleRequestRemove({
                                      id: sp.id,
                                      kind: 'marriage',
                                      label: spouseDisplay,
                                    })
                                  }
                                >
                                  <Trash2 className="size-3.5" />
                                </Button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>

                  {/* Children */}
                  <section className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="flex items-center gap-1.5 text-sm font-semibold">
                        <Users className="size-4" /> Con ({person.children.length})
                      </h4>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs"
                        onClick={() => onAddChild(person.id, person.fullName)}
                      >
                        <UserPlus className="mr-1 size-3.5" />
                        {isAdmin ? 'Thêm' : 'Đề xuất'}
                      </Button>
                    </div>
                    {person.children.length === 0 ? (
                      <p className="text-muted-foreground rounded-lg border border-dashed px-3 py-3 text-center text-xs">
                        Chưa có thông tin con cái.
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {person.children.map((link) => (
                          <div
                            key={link.relationshipId}
                            className="hover:bg-accent/40 flex items-center justify-between rounded-xl border px-3 py-2.5 text-sm transition-colors"
                          >
                            <button
                              type="button"
                              onClick={() => onSelectPerson(link.person.id)}
                              className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                            >
                              <PersonAvatar
                                size="sm"
                                avatar={link.person.avatar}
                                gender={link.person.gender}
                                name={link.person.fullName}
                                isDeceased={link.person.isDeceased}
                              />
                              <span className="min-w-0">
                                <span className="hover:text-primary block truncate font-medium">
                                  {link.person.fullName}
                                </span>
                                <span className="text-muted-foreground text-[11px]">
                                  {PARENT_CHILD_TYPE_LABELS[link.type]}
                                </span>
                              </span>
                            </button>
                            <Button
                              size="icon"
                              variant="ghost"
                              disabled={isRemovingRel}
                              title={isAdmin ? 'Gỡ quan hệ' : 'Đề xuất gỡ'}
                              className="text-muted-foreground hover:text-destructive size-7"
                              aria-label={
                                isAdmin
                                  ? `Gỡ quan hệ con với ${link.person.fullName}`
                                  : `Đề xuất gỡ quan hệ con với ${link.person.fullName}`
                              }
                              onClick={() =>
                                handleRequestRemove({
                                  kind: 'child',
                                  id: link.relationshipId,
                                  label: link.person.fullName,
                                })
                              }
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                </TabsContent>

                <TabsContent value="records" className="space-y-5">
                  <section className="space-y-2">
                    <h4 className="flex items-center gap-1.5 text-sm font-semibold">
                      <Calendar className="size-4" /> Dấu mốc ({person.milestones.length})
                    </h4>
                    {person.milestones.length === 0 ? (
                      <p className="text-muted-foreground rounded-lg border border-dashed px-3 py-3 text-center text-xs">
                        Chưa có dấu mốc nào liên quan.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {person.milestones.map((ms) => {
                          const hasSolar = Boolean(ms.eventYear || ms.eventMonth || ms.eventDay);
                          const lunarDay =
                            ms.lunarDay ?? (ms.isLunar && !hasSolar ? ms.eventDay : null);
                          const lunarMonth =
                            ms.lunarMonth ?? (ms.isLunar && !hasSolar ? ms.eventMonth : null);
                          const lunarYear =
                            ms.lunarYear ?? (ms.isLunar && !hasSolar ? ms.eventYear : null);
                          const hasLunar = Boolean(lunarYear || lunarMonth || lunarDay);

                          return (
                            <div
                              key={ms.id}
                              className="space-y-1.5 rounded-xl border px-3.5 py-2.5 text-xs"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="text-sm font-medium">{ms.title}</p>
                                <div className="flex flex-wrap items-center gap-1">
                                  <Badge variant="outline" className="text-[10px]">
                                    {MILESTONE_TYPE_LABELS[ms.type]}
                                  </Badge>
                                  {ms.allPersons ? (
                                    <Badge
                                      variant="outline"
                                      className="gap-1 border-violet-500/30 bg-violet-500/10 text-[10px] text-violet-700 dark:text-violet-300"
                                    >
                                      <Users className="size-2.5" />
                                      Cả họ
                                    </Badge>
                                  ) : null}
                                </div>
                              </div>
                              <div className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1">
                                {hasSolar && !ms.isLunar ? (
                                  <span
                                    title="Dương lịch"
                                    className="inline-flex items-center gap-1 tabular-nums"
                                  >
                                    <Sun className="size-3 shrink-0 text-amber-500" />
                                    {formatPartialDate(ms.eventYear, ms.eventMonth, ms.eventDay)}
                                  </span>
                                ) : null}
                                {hasLunar ? (
                                  <span
                                    title="Âm lịch"
                                    className="inline-flex items-center gap-1 tabular-nums"
                                  >
                                    <Moon className="size-3 shrink-0 text-indigo-400" />
                                    {formatPartialDate(lunarYear, lunarMonth, lunarDay, true)}
                                  </span>
                                ) : null}
                                {!hasSolar && !hasLunar ? (
                                  <span className="inline-flex items-center gap-1 tabular-nums">
                                    <Calendar className="size-3 shrink-0" />
                                    Chưa rõ ngày
                                  </span>
                                ) : null}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>

                  <section className="space-y-2">
                    <h4 className="flex items-center gap-1.5 text-sm font-semibold">
                      <FileText className="size-4" /> Tài liệu ({person.documents.length})
                    </h4>
                    {person.documents.length === 0 ? (
                      <p className="text-muted-foreground rounded-lg border border-dashed px-3 py-3 text-center text-xs">
                        Chưa có tài liệu nào gắn với thành viên này.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {person.documents.map((doc) => {
                          const isDownloading = downloadingDocId === doc.id;
                          return (
                            <div
                              key={doc.id}
                              className="flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs"
                            >
                              <div className="min-w-0 flex-1 space-y-1">
                                <p className="truncate text-sm font-medium">{doc.name}</p>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-muted-foreground tabular-nums">
                                    {formatFileSize(doc.fileSize)}
                                  </span>
                                  <Badge
                                    variant="outline"
                                    className={
                                      doc.accessLevel === 'ADMINS_ONLY'
                                        ? 'gap-1 border-amber-500/30 bg-amber-500/10 text-[10px] text-amber-700 dark:text-amber-300'
                                        : 'gap-1 border-emerald-500/30 bg-emerald-500/10 text-[10px] text-emerald-700 dark:text-emerald-300'
                                    }
                                  >
                                    {doc.accessLevel === 'ADMINS_ONLY' ? (
                                      <Lock className="size-2.5 shrink-0" />
                                    ) : (
                                      <Globe className="size-2.5 shrink-0" />
                                    )}
                                    {ACCESS_LEVEL_LABELS[doc.accessLevel]}
                                  </Badge>
                                  {doc.allPersons ? (
                                    <Badge
                                      variant="outline"
                                      className="gap-1 border-violet-500/30 bg-violet-500/10 text-[10px] text-violet-700 dark:text-violet-300"
                                    >
                                      <Users className="size-2.5 shrink-0" />
                                      Cả họ
                                    </Badge>
                                  ) : null}
                                </div>
                              </div>
                              <Button
                                size="icon"
                                variant="ghost"
                                title="Tải xuống tài liệu"
                                className="size-8 shrink-0"
                                aria-label={`Tải xuống ${doc.name}`}
                                disabled={Boolean(downloadingDocId)}
                                onClick={() => void handleDownload(doc.id, doc.originalFileName)}
                              >
                                {isDownloading ? (
                                  <Loader2 className="size-3.5 animate-spin" />
                                ) : (
                                  <Download className="size-3.5" />
                                )}
                              </Button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>
                </TabsContent>
              </Tabs>
            )}
          </div>

          {person ? (
            <SheetFooter className="shrink-0 flex-row flex-wrap items-center justify-end gap-2 border-t px-4 py-3 sm:px-6">
              {isAdmin ? (
                <Button
                  variant="ghost"
                  onClick={() => setConfirmDeleteOpen(true)}
                  className="text-destructive hover:text-destructive mr-auto"
                >
                  <Trash2 className="size-3.5" />
                  Xóa
                </Button>
              ) : null}
              {onHighlightLineage ? (
                <Button
                  variant="outline"
                  onClick={() => {
                    onHighlightLineage(person.id);
                    onOpenChange(false);
                  }}
                >
                  Tô sáng trực hệ
                </Button>
              ) : null}
              <Button variant="outline" onClick={() => onEdit(person)}>
                <Edit3 className="size-3.5" />
                {isAdmin ? 'Chỉnh sửa' : 'Đề xuất sửa'}
              </Button>
            </SheetFooter>
          ) : null}
        </SheetContent>
      </Sheet>

      {/* Delete Person Confirmation */}
      <AlertDialog open={confirmDeleteOpen} onOpenChange={setConfirmDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xác nhận xóa thành viên?</AlertDialogTitle>
            <AlertDialogDescription>
              Thao tác này sẽ xóa mềm <strong>{person?.fullName}</strong> khỏi cây gia phả và gỡ
              toàn bộ quan hệ cha mẹ - con cái, hôn nhân liên quan. Tài khoản đăng nhập được liên
              kết (nếu có) sẽ KHÔNG bị xóa.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletePersonMutation.isPending}>Hủy</AlertDialogCancel>
            <AlertDialogAction
              disabled={deletePersonMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(e) => {
                e.preventDefault();
                deletePersonMutation.mutate();
              }}
            >
              {deletePersonMutation.isPending ? 'Đang xóa...' : 'Xác nhận xóa'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Remove Relationship Confirmation (Admins & Member Proposals) */}
      <AlertDialog
        open={Boolean(pendingRemove)}
        onOpenChange={(v) => !v && !isRemovingRel && setPendingRemove(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {isAdmin ? 'Xác nhận gỡ liên kết quan hệ?' : 'Gửi đề xuất gỡ liên kết quan hệ?'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {isAdmin ? 'Bạn sắp gỡ quan hệ ' : 'Bạn sắp gửi đề xuất gỡ quan hệ '}
              {pendingRemove?.kind === 'marriage'
                ? 'hôn nhân'
                : pendingRemove?.kind === 'parent'
                  ? 'bố/mẹ'
                  : 'con cái'}{' '}
              với <strong>{pendingRemove?.label}</strong>. Các hồ sơ thành viên trong cây vẫn được
              giữ nguyên.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isRemovingRel}>Hủy</AlertDialogCancel>
            <AlertDialogAction
              disabled={isRemovingRel}
              onClick={(e) => {
                e.preventDefault();
                if (!pendingRemove) return;
                if (pendingRemove.kind === 'marriage') {
                  removeMarriageMutation.mutate({
                    label: pendingRemove.label,
                    marriageId: pendingRemove.id,
                  });
                } else {
                  removeParentChildMutation.mutate({
                    relId: pendingRemove.id,
                    kind: pendingRemove.kind,
                    label: pendingRemove.label,
                  });
                }
              }}
            >
              {isRemovingRel ? 'Đang xử lý...' : isAdmin ? 'Xác nhận gỡ' : 'Gửi đề xuất'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
