'use client';

import {
  User,
  Edit3,
  Heart,
  Link2,
  Scale,
  Trash2,
  GitFork,
  Network,
  FileText,
  ArrowLeft,
  ExternalLink,
} from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';
import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import {
  getPerson,
  listPersons,
  deletePerson,
  updatePerson,
  linkUserPerson,
  buildSignedMediaUrl,
  proposeIdentityLink,
  createMediaSignedUrl,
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
import { PageHeader } from '@/components/ui/page-header';
import { ErrorState } from '@/components/ui/state-display';
import { hasPermission, hasSystemAdminRole } from '@/lib/auth/permissions';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';
import { Card, CardTitle, CardHeader, CardContent, CardDescription } from '@/components/ui/card';

export default function PersonDetailPage() {
  const params = useParams<{ id: string }>();

  const router = useRouter();

  const queryClient = useQueryClient();

  const currentUser = useCurrentUserStore((s) => s.currentUser);

  const [notes, setNotes] = useState('');
  const [fullName, setFullName] = useState('');
  const [hometown, setHometown] = useState('');
  const [editing, setEditing] = useState(false);
  const [biography, setBiography] = useState('');
  const [birthPlace, setBirthPlace] = useState('');
  const [commonName, setCommonName] = useState('');
  const [occupation, setOccupation] = useState('');
  const [burialPlace, setBurialPlace] = useState('');
  const [mergeReason, setMergeReason] = useState('');
  const [courtesyName, setCourtesyName] = useState('');
  const [targetMergeId, setTargetMergeId] = useState('');
  const [historicalNotes, setHistoricalNotes] = useState('');

  const permissions = currentUser?.permissions ?? [];
  const isSystemAdmin = hasSystemAdminRole(currentUser?.roles);
  const canCreatePerson = hasPermission(permissions, 'persons', 'create');
  const canUpdatePerson = hasPermission(permissions, 'persons', 'update');
  const canDeletePerson = hasPermission(permissions, 'persons', 'delete');

  const personId = params.id;

  const {
    error,
    isError,
    refetch,
    isLoading,
    data: person,
  } = useQuery({
    enabled: Boolean(personId),
    queryKey: ['person', personId],
    queryFn: () => getPerson(personId),
  });

  const { data: candidatesData } = useQuery({
    enabled: Boolean(person && canCreatePerson),
    queryKey: ['persons', 'identity-candidates'],
    queryFn: () => listPersons({ limit: 80 }),
  });

  const startEdit = () => {
    if (!person) return;
    setFullName(person.fullName);
    setCommonName(person.commonName ?? '');
    setCourtesyName(person.courtesyName ?? '');
    setHometown(person.hometown ?? '');
    setBirthPlace(person.birthPlace ?? '');
    setBurialPlace(person.burialPlace ?? '');
    setOccupation(person.occupation ?? '');
    setBiography(person.biography ?? '');
    setHistoricalNotes(person.historicalNotes ?? '');
    setNotes(person.notes ?? '');
    setEditing(true);
  };

  const updateMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể lưu thay đổi hồ sơ.')),
    mutationFn: () =>
      updatePerson(personId, {
        notes: notes.trim() || undefined,
        fullName: fullName.trim() || undefined,
        hometown: hometown.trim() || undefined,
        biography: biography.trim() || undefined,
        birthPlace: birthPlace.trim() || undefined,
        commonName: commonName.trim() || undefined,
        occupation: occupation.trim() || undefined,
        burialPlace: burialPlace.trim() || undefined,
        courtesyName: courtesyName.trim() || undefined,
        historicalNotes: historicalNotes.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success('Đã cập nhật tiểu sử hồ sơ cá nhân');
      setEditing(false);
      void queryClient.invalidateQueries({ queryKey: ['person', personId] });
      void queryClient.invalidateQueries({ queryKey: ['persons'] });
    },
  });

  const deleteMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể lưu trữ ẩn hồ sơ này.')),
    mutationFn: () => deletePerson(personId, 'Đưa hồ sơ cá nhân vào lưu trữ ẩn'),
    onSuccess: () => {
      toast.success('Đã đưa hồ sơ cá nhân vào lưu trữ ẩn');
      router.push('/persons');
    },
  });

  const linkSelfMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể liên kết tài khoản.')),
    mutationFn: () =>
      linkUserPerson(personId, {
        isPrimary: true,
        linkType: 'SELF',
        userId: currentUser!.id,
      }),
    onSuccess: () => {
      toast.success('Đã xác nhận đây là hồ sơ cá nhân của tài khoản bạn');
      void queryClient.invalidateQueries({ queryKey: ['person', personId] });
    },
  });

  const proposeMergeMutation = useMutation({
    onError: (err: unknown) =>
      toast.error(toFriendlyVietnameseError(err, 'Không thể gửi yêu cầu đối chiếu hồ sơ.')),
    mutationFn: () =>
      proposeIdentityLink({
        sourcePersonId: personId,
        targetPersonId: targetMergeId,
        genealogyId: person?.genealogyProfiles?.[0]?.genealogyId,
        reason: mergeReason.trim() || 'Đề xuất xác nhận hai hồ sơ là cùng một người',
      }),
    onSuccess: () => {
      toast.success('Đã gửi yêu cầu đối chiếu lên Ban quản trị (không tự động gộp hồ sơ)');
      setTargetMergeId('');
      setMergeReason('');
    },
  });

  const openDocument = async (mediaId: string) => {
    try {
      const signed = await createMediaSignedUrl(mediaId);
      window.open(buildSignedMediaUrl(signed.url), '_blank', 'noopener,noreferrer');
    } catch (err) {
      toast.error(
        toFriendlyVietnameseError(err, 'Bạn chưa có quyền mở xem tài liệu đính kèm này.'),
      );
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="text-muted-foreground py-10 text-center text-sm">
          Đang mở trang tiểu sử cá nhân...
        </CardContent>
      </Card>
    );
  }
  if (isError || !person) {
    return (
      <ErrorState
        retryLabel="Thử tải lại"
        onRetry={() => void refetch()}
        title="Không thể mở trang tiểu sử này"
        description={toFriendlyVietnameseError(
          error,
          'Không tìm thấy hồ sơ hoặc bạn chưa được cấp quyền xem.',
        )}
      />
    );
  }

  const firstGenealogyId = person.genealogyProfiles?.[0]?.genealogyId;
  const isLinkedSelf = (person.userLinks ?? []).some(
    (l) => l.userId === currentUser?.id && l.linkType === 'SELF',
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={person.fullName}
        icon={<User className="size-5" />}
        description={
          [
            person.commonName ? `Tên thường gọi: ${person.commonName}` : null,
            person.courtesyName ? `Tên tự / hiệu: ${person.courtesyName}` : null,
          ]
            .filter(Boolean)
            .join(' • ') || 'Trang tiểu sử & quan hệ gia đình trong hệ thống gia phả'
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline">
              <Link href="/persons">
                <ArrowLeft className="size-4" />
                Danh mục hồ sơ
              </Link>
            </Button>
            {canUpdatePerson && (
              <Button variant="outline" onClick={startEdit}>
                <Edit3 className="size-4" />
                Chỉnh sửa tiểu sử
              </Button>
            )}
            {canUpdatePerson && currentUser?.id && !isLinkedSelf && !isSystemAdmin && (
              <Button
                variant="outline"
                disabled={linkSelfMutation.isPending}
                onClick={() => linkSelfMutation.mutate()}
              >
                <Link2 className="size-4" />
                Nhận làm hồ sơ của tôi
              </Button>
            )}
            <Button asChild variant="outline">
              <Link href={`/kinship?personAId=${person.id}`}>
                <Scale className="size-4" />
                Tra cứu vai vế
              </Link>
            </Button>
            {firstGenealogyId && (
              <Button asChild>
                <Link href={`/genealogies/${firstGenealogyId}/graph?centerPersonId=${person.id}`}>
                  <Network className="size-4" />
                  Sơ đồ người thân
                </Link>
              </Button>
            )}
          </div>
        }
      />

      {/* Điều hướng gia phả bên ngoại / dòng họ liên quan */}
      {(person.maternalTargets?.length ?? 0) > 0 && (
        <Card className="border-primary/40 bg-primary/5">
          <CardContent className="flex flex-col gap-2.5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-0.5">
              <div className="text-foreground text-sm font-semibold">
                Kết nối sang gia phả dòng họ liên quan
              </div>
              <p className="text-muted-foreground text-xs">
                Cá nhân này là cầu nối tới sổ gia phả dòng họ khác mà bạn được phép xem.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {person.maternalTargets!.map((t) => (
                <Button asChild size="sm" key={t.genealogyId}>
                  <Link href={`/genealogies/${t.genealogyId}/tree`}>
                    <ExternalLink className="size-3.5" />
                    Mở gia phả dòng họ ({t.genealogyName})
                  </Link>
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Tiểu sử & Các sổ gia phả ghi danh */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="border-t-primary border-t-4">
          <CardHeader className="flex flex-row items-start justify-between gap-2">
            <div>
              <CardTitle className="text-base">Tiểu sử & Thông tin cá nhân</CardTitle>
              <CardDescription className="mt-1 flex flex-wrap gap-1.5">
                <Badge variant="secondary">{getGenderLabel(person.gender)}</Badge>
                <Badge variant="secondary">{getLivingStatusLabel(person.livingStatus)}</Badge>
                <Badge variant="outline">{getVerificationLabel(person.verificationStatus)}</Badge>
                {isLinkedSelf && <Badge>Hồ sơ của chính tôi</Badge>}
              </CardDescription>
            </div>
            {canDeletePerson && (
              <ConfirmActionButton
                label="Lưu trữ ẩn"
                confirmLabel="Đồng ý ẩn hồ sơ"
                icon={<Trash2 className="size-3.5" />}
                onConfirm={() => deleteMutation.mutate()}
                title={`Đưa hồ sơ "${person.fullName}" vào lưu trữ ẩn?`}
                description="Hồ sơ sẽ được ẩn khỏi danh sách tra cứu thường ngày nhưng không bị mất lịch sử trong nhật ký hệ thống."
              />
            )}
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="bg-muted/35 grid gap-2.5 rounded-lg border p-3 sm:grid-cols-2">
              <div>
                <span className="text-muted-foreground block text-xs">Ngày / Năm sinh</span>
                <strong className="text-foreground">
                  {person.birthDateText || person.birthYear || 'Chưa rõ'}
                </strong>{' '}
                <span className="text-muted-foreground text-xs">
                  ({getCalendarLabel(person.birthCalendar)})
                </span>
              </div>
              <div>
                <span className="text-muted-foreground block text-xs">Ngày / Năm mất</span>
                <strong className="text-foreground">
                  {person.deathDateText ||
                    person.deathYear ||
                    (person.livingStatus === 'ALIVE' ? 'Còn sống' : 'Chưa rõ')}
                </strong>
              </div>
              <div>
                <span className="text-muted-foreground block text-xs">Quê quán</span>
                <span className="font-medium">{person.hometown || 'Chưa ghi nhận'}</span>
              </div>
              <div>
                <span className="text-muted-foreground block text-xs">Nơi sinh</span>
                <span className="font-medium">{person.birthPlace || 'Chưa ghi nhận'}</span>
              </div>
              {person.burialPlace && (
                <div>
                  <span className="text-muted-foreground block text-xs">Nơi an táng / Mộ phần</span>
                  <span className="font-medium">{person.burialPlace}</span>
                </div>
              )}
              {person.occupation && (
                <div>
                  <span className="text-muted-foreground block text-xs">Nghề nghiệp / Chức vụ</span>
                  <span className="font-medium">{person.occupation}</span>
                </div>
              )}
            </div>

            {person.biography && (
              <div className="space-y-1 pt-1">
                <div className="text-foreground font-semibold">Tiểu sử:</div>
                <p className="text-muted-foreground leading-relaxed whitespace-pre-line">
                  {person.biography}
                </p>
              </div>
            )}

            {person.historicalNotes && (
              <div className="space-y-1 pt-1">
                <div className="text-foreground font-semibold">Công trạng & Ghi chép lịch sử:</div>
                <p className="text-muted-foreground leading-relaxed whitespace-pre-line">
                  {person.historicalNotes}
                </p>
              </div>
            )}

            {person.notes && (
              <div className="space-y-1 pt-1">
                <div className="text-foreground font-semibold">Ghi chú thêm:</div>
                <p className="text-muted-foreground leading-relaxed whitespace-pre-line">
                  {person.notes}
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Các sổ gia phả có ghi danh</CardTitle>
            <CardDescription className="text-xs sm:text-sm">
              Một cá nhân có thể xuất hiện trong nhiều sổ gia phả (ví dụ vừa ở họ cha vừa là phối
              ngẫu ở họ chồng) với số đời riêng.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {(person.genealogyProfiles ?? []).length === 0 ? (
              <p className="text-muted-foreground text-sm">
                Hồ sơ này hiện chưa được đưa vào cuốn sổ gia phả nào.
              </p>
            ) : (
              person.genealogyProfiles!.map((gp) => (
                <div
                  key={gp.id}
                  className="bg-muted/30 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border p-3"
                >
                  <div>
                    <div className="text-sm font-semibold">
                      {gp.genealogy?.name ?? 'Sổ gia phả'}
                    </div>
                    <div className="text-muted-foreground mt-0.5 text-xs">
                      {[
                        gp.branch?.name,
                        gp.generationIndex !== null && gp.generationIndex !== undefined
                          ? `Đời thứ ${gp.generationIndex}`
                          : 'Chưa ghi đời',
                        gp.branchRole,
                      ]
                        .filter(Boolean)
                        .join(' • ')}
                    </div>
                  </div>
                  <div className="flex gap-1.5">
                    <Button asChild size="sm" variant="outline">
                      <Link href={`/genealogies/${gp.genealogyId}/tree`}>
                        <GitFork className="size-3.5" />
                        Xem phả đồ
                      </Link>
                    </Button>
                    <Button asChild size="sm">
                      <Link href={`/genealogies/${gp.genealogyId}`}>Mở sổ phả</Link>
                    </Button>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Quan hệ gia đình: Cha mẹ - Vợ chồng - Con cái (hiển thị đầy đủ cả con của con gái) */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2.5">
            <CardTitle className="text-base">Cha & Mẹ</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {(person.relationships?.parents ?? []).length === 0 ? (
              <p className="text-muted-foreground text-xs">Chưa ghi nhận thông tin cha mẹ.</p>
            ) : (
              person.relationships!.parents.map((rel) => (
                <Link
                  key={rel.id}
                  href={`/persons/${rel.parent.id}`}
                  className="hover:bg-accent/60 flex items-center justify-between rounded-lg border p-2.5 transition-colors"
                >
                  <div>
                    <div className="font-medium">{rel.parent.fullName}</div>
                    <div className="text-muted-foreground text-xs">
                      {getParentChildLabel(rel.relationType)}
                    </div>
                  </div>
                  {rel.parent.birthYear && (
                    <Badge variant="outline" className="text-xs">
                      Sinh {rel.parent.birthYear}
                    </Badge>
                  )}
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2.5">
            <CardTitle className="text-base">Hôn nhân (Vợ / Chồng)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {(person.relationships?.marriages ?? []).length === 0 ? (
              <p className="text-muted-foreground text-xs">Chưa ghi nhận thông tin hôn nhân.</p>
            ) : (
              person.relationships!.marriages.map((m) => {
                const spouse = m.personA.id === person.id ? m.personB : m.personA;
                return (
                  <Link
                    key={m.id}
                    href={`/persons/${spouse.id}`}
                    className="hover:bg-accent/60 flex items-center justify-between gap-2 rounded-lg border p-2.5 transition-colors"
                  >
                    <span className="flex items-center gap-1.5 font-medium">
                      <Heart className="text-primary size-3.5 shrink-0" />
                      {spouse.fullName}
                    </span>
                    <Badge className="text-xs" variant="secondary">
                      {getMarriageStatusLabel(m.status)}
                    </Badge>
                  </Link>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2.5">
            <CardTitle className="text-base">Các con</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {(person.relationships?.children ?? []).length === 0 ? (
              <p className="text-muted-foreground text-xs">Chưa ghi nhận thông tin con cái.</p>
            ) : (
              person.relationships!.children.map((rel) => (
                <Link
                  key={rel.id}
                  href={`/persons/${rel.child.id}`}
                  className="hover:bg-accent/60 flex items-center justify-between gap-2 rounded-lg border p-2.5 transition-colors"
                >
                  <div>
                    <div className="font-medium">{rel.child.fullName}</div>
                    <div className="text-muted-foreground text-xs">
                      {getGenderLabel(rel.child.gender)}
                      {rel.child.birthYear ? ` • Sinh ${rel.child.birthYear}` : ''}
                    </div>
                  </div>
                  {rel.birthOrder && (
                    <Badge className="text-xs" variant="secondary">
                      Con thứ {rel.birthOrder}
                    </Badge>
                  )}
                </Link>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Tư liệu đính kèm & Đối chiếu hồ sơ trùng */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Tư liệu & Hình ảnh gắn với cá nhân</CardTitle>
            <CardDescription className="text-xs sm:text-sm">
              Các tài liệu, di ảnh, bằng sắc liên quan tới cá nhân trong kho lưu trữ dòng họ.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {(person.mediaItems ?? []).length === 0 ? (
              <p className="text-muted-foreground text-xs">
                Chưa có tư liệu đính kèm riêng cho cá nhân này.
              </p>
            ) : (
              person.mediaItems!.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-2 rounded-lg border p-2.5"
                >
                  <span className="flex items-center gap-2 font-medium">
                    <FileText className="text-primary size-4 shrink-0" />
                    {m.title || 'Tư liệu đính kèm'}
                  </span>
                  <Button size="sm" variant="outline" onClick={() => void openDocument(m.id)}>
                    Mở xem tư liệu
                  </Button>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {canCreatePerson && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Đối chiếu xác nhận hai hồ sơ là cùng một người
              </CardTitle>
              <CardDescription className="text-xs sm:text-sm">
                Hệ thống tuyệt đối không tự động gộp hồ sơ chỉ vì trùng họ tên hay năm sinh. Yêu cầu
                đối chiếu sẽ được Ban quản trị kiểm tra và lưu vào lịch sử.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3">
              <FormField htmlFor="merge-target" label="Chọn hồ sơ cần đối chiếu với người này">
                <select
                  id="merge-target"
                  value={targetMergeId}
                  className={SELECT_CLASS_NAME}
                  onChange={(e) => setTargetMergeId(e.target.value)}
                >
                  <option value="">-- Chọn hồ sơ cá nhân đối chiếu --</option>
                  {(candidatesData?.items ?? [])
                    .filter((c) => c.id !== person.id)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.fullName} {c.birthYear ? `(Sinh ${c.birthYear})` : ''}
                      </option>
                    ))}
                </select>
              </FormField>

              <FormField
                htmlFor="merge-reason"
                label="Căn cứ chứng minh hai hồ sơ là cùng một người"
              >
                <Input
                  id="merge-reason"
                  value={mergeReason}
                  onChange={(e) => setMergeReason(e.target.value)}
                  placeholder="Ví dụ: Cùng là cụ bà Trần Thị Lan ghi trong sổ họ Nguyễn và họ Trần"
                />
              </FormField>

              <div>
                <Button
                  variant="secondary"
                  onClick={() => proposeMergeMutation.mutate()}
                  disabled={!targetMergeId || proposeMergeMutation.isPending}
                >
                  <Link2 className="size-4" />
                  {proposeMergeMutation.isPending
                    ? 'Đang gửi yêu cầu...'
                    : 'Gửi yêu cầu xác minh cùng một người'}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Ngăn kéo chỉnh sửa tiểu sử */}
      <Sheet open={editing} onOpenChange={setEditing}>
        <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-2xl">
          <SheetHeader className="border-b px-5 py-4 pr-10">
            <SheetTitle className="text-base font-semibold">
              Chỉnh sửa tiểu sử — {person.fullName}
            </SheetTitle>
            <SheetDescription className="text-xs sm:text-sm">
              Cập nhật họ tên, tên hiệu, quê quán, mộ phần và bài viết tiểu sử cá nhân.
            </SheetDescription>
          </SheetHeader>

          <form
            className="flex min-h-0 flex-1 flex-col"
            onSubmit={(e) => {
              e.preventDefault();
              if (!fullName.trim()) return;
              updateMutation.mutate();
            }}
          >
            <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto px-5 py-4">
              <div className="grid gap-3.5 sm:grid-cols-3">
                <FormField required htmlFor="ed-name" label="Họ và tên">
                  <Input
                    required
                    id="ed-name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </FormField>
                <FormField htmlFor="ed-common" label="Tên thường gọi">
                  <Input
                    id="ed-common"
                    value={commonName}
                    onChange={(e) => setCommonName(e.target.value)}
                  />
                </FormField>
                <FormField htmlFor="ed-courtesy" label="Tên tự / Tên hiệu">
                  <Input
                    id="ed-courtesy"
                    value={courtesyName}
                    onChange={(e) => setCourtesyName(e.target.value)}
                  />
                </FormField>
              </div>

              <div className="grid gap-3.5 sm:grid-cols-2">
                <FormField label="Quê quán" htmlFor="ed-home">
                  <Input
                    id="ed-home"
                    value={hometown}
                    onChange={(e) => setHometown(e.target.value)}
                  />
                </FormField>
                <FormField label="Nơi sinh" htmlFor="ed-birthplace">
                  <Input
                    id="ed-birthplace"
                    value={birthPlace}
                    onChange={(e) => setBirthPlace(e.target.value)}
                  />
                </FormField>
                <FormField htmlFor="ed-burial" label="Nơi an táng / Mộ phần">
                  <Input
                    id="ed-burial"
                    value={burialPlace}
                    placeholder="Ví dụ: Nghĩa trang dòng họ tại..."
                    onChange={(e) => setBurialPlace(e.target.value)}
                  />
                </FormField>
                <FormField htmlFor="ed-occ" label="Nghề nghiệp / Chức vụ">
                  <Input
                    id="ed-occ"
                    value={occupation}
                    onChange={(e) => setOccupation(e.target.value)}
                  />
                </FormField>
              </div>

              <FormField htmlFor="ed-bio" label="Tiểu sử cuộc đời">
                <Textarea
                  rows={3}
                  id="ed-bio"
                  value={biography}
                  onChange={(e) => setBiography(e.target.value)}
                />
              </FormField>

              <FormField htmlFor="ed-hist" label="Công trạng & Ghi chép lịch sử">
                <Textarea
                  rows={2}
                  id="ed-hist"
                  value={historicalNotes}
                  onChange={(e) => setHistoricalNotes(e.target.value)}
                />
              </FormField>

              <FormField htmlFor="ed-notes" label="Ghi chú thêm">
                <Textarea
                  rows={2}
                  id="ed-notes"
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
        </SheetContent>
      </Sheet>
    </div>
  );
}
