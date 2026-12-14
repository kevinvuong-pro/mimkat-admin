'use client';

import { toast } from 'sonner';
import { useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Edit, Camera, Loader2, KeyRound, UserRound, ShieldCheck } from 'lucide-react';

import type { Locale } from '@/types/i18n';
import { Badge } from '@/components/ui/badge';
import { User, ErrorResponse } from '@/types';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useI18n } from '@/providers/i18n-provider';
import { hasPermission } from '@/lib/auth/permissions';
import { PageHeader } from '@/components/ui/page-header';
import { ErrorState } from '@/components/ui/state-display';
import { getIntlLocale } from '@/lib/formatting/formatters';
import { getUserInitials, DEFAULT_AVATAR_URL } from '@/lib/utils';
import { uploadAvatar, getProfileByIdentifier } from '@/services/users';
import { ChangePasswordSheet } from './_components/change-password-sheet';
import { EditProfileDialog } from '@/components/profile/edit-profile-dialog';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';
import { Card, CardTitle, CardHeader, CardContent, CardDescription } from '@/components/ui/card';

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <span className="text-muted-foreground shrink-0 text-sm">{label}</span>
      <span className="min-w-0 text-sm font-medium break-words sm:text-right">{value}</span>
    </div>
  );
}

function formatMemberSince(date: string | undefined, locale: Locale) {
  if (!date) return '—';
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return '—';

  return new Intl.DateTimeFormat(getIntlLocale(locale), { dateStyle: 'medium' }).format(parsed);
}

export default function ProfilePage() {
  const router = useRouter();

  const { t, locale } = useI18n();

  const queryClient = useQueryClient();

  const avatarInputRef = useRef<HTMLInputElement>(null);

  const { identifier } = useParams<{ identifier: string }>();

  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [redirectingFromIdentifier, setRedirectingFromIdentifier] = useState<null | string>(null);

  const currentUser = useCurrentUserStore((state) => state.currentUser);

  const { mutate: saveAvatar, isPending: isUploadingAvatar } = useMutation({
    onError: (uploadError) => toast.error(uploadError.message),
    mutationFn: (file: File) => uploadAvatar({ file }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['getMe'] });
      toast.success(t.profile.avatarUpdated);
    },
  });

  const accessLabel =
    (hasPermission(currentUser?.permissions ?? [], '*', '*')
      ? t.profile.systemAdmin
      : (currentUser?.roles ?? [])
          .map(({ name }: { name: string }) => name.charAt(0).toUpperCase() + name.slice(1))
          .join(' & ')) || '—';

  const isOwnProfile =
    currentUser?.id === identifier ||
    (Boolean(currentUser?.username) &&
      identifier.toLowerCase() === currentUser?.username?.toLowerCase());
  const isProfileTransitioning = redirectingFromIdentifier === identifier;
  const showOwnProfile = isOwnProfile || isProfileTransitioning;

  const {
    error,
    isLoading,
    data: publicProfile,
  } = useQuery({
    enabled: Boolean(currentUser && !showOwnProfile),
    queryKey: ['getProfileByIdentifier', identifier],
    queryFn: () => getProfileByIdentifier({ identifier }),
  });

  const displayUser = (showOwnProfile ? currentUser : publicProfile) as null | User | undefined;

  const onAvatarChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (!allowedTypes.includes(file.type)) {
      toast.error(t.profile.fileTypeError);
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error(t.profile.maxSizeError.replace('{size}', '5MB'));
      return;
    }

    saveAvatar(file);
  };

  if (!showOwnProfile && isLoading) {
    return (
      <div className="@container/main flex w-full max-w-full min-w-0 flex-col gap-6">
        <PageHeader
          title={t.profile.title}
          description={t.profile.description}
          icon={<UserRound className="size-5" />}
        />
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>{t.profile.contact}</CardTitle>
              <CardDescription>{t.profile.contactDescription}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-4">
                <Skeleton className="size-16 rounded-xl" />
                <div className="space-y-2">
                  <Skeleton className="h-5 w-40" />
                  <Skeleton className="h-4 w-28" />
                </div>
              </div>
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-2/3" />
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  if ((!showOwnProfile && error) || !displayUser) {
    return (
      <div className="@container/main flex w-full max-w-full min-w-0 flex-col gap-6">
        <PageHeader
          title={t.profile.title}
          description={t.profile.description}
          icon={<UserRound className="size-5" />}
        />
        <ErrorState
          title={
            (error as null | ErrorResponse)?.statusCode === 404
              ? t.profile.userNotFound
              : t.profile.errorLoading
          }
        />
      </div>
    );
  }

  return (
    <div className="@container/main flex w-full max-w-full min-w-0 flex-col gap-6">
      <PageHeader
        title={t.profile.title}
        description={t.profile.description}
        icon={<UserRound className="size-5" />}
      />

      <div
        className={
          showOwnProfile && currentUser
            ? 'grid gap-6 lg:grid-cols-2 lg:items-stretch'
            : 'grid gap-6'
        }
      >
        <Card
          className={showOwnProfile && currentUser ? 'min-w-0' : 'mx-auto w-full max-w-2xl min-w-0'}
        >
          <CardHeader>
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0 flex-1 space-y-2">
                <CardTitle>{t.profile.contact}</CardTitle>
                <CardDescription>{t.profile.contactDescription}</CardDescription>
              </div>
              {showOwnProfile && (
                <Button
                  type="button"
                  variant="outline"
                  className="shrink-0"
                  onClick={() => setIsEditDialogOpen(true)}
                >
                  <Edit />
                  {t.profile.edit}
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="@container/profile-avatar">
            <div className="mb-6 flex flex-col gap-4 rounded-lg border p-4 @sm/profile-avatar:flex-row @sm/profile-avatar:items-center @sm/profile-avatar:justify-between">
              <div className="flex min-w-0 flex-1 items-center gap-3 @sm/profile-avatar:gap-4">
                <Avatar className="size-16 shrink-0 rounded-xl @sm/profile-avatar:size-20">
                  <AvatarImage
                    alt={displayUser.fullName || t.profile.photo}
                    src={displayUser.avatar || DEFAULT_AVATAR_URL}
                  />
                  <AvatarFallback className="rounded-xl text-base font-medium">
                    {getUserInitials(displayUser.fullName, displayUser.username ?? undefined)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">
                    {displayUser.fullName || displayUser.username || '—'}
                  </p>
                  {displayUser.username && (
                    <p className="text-muted-foreground truncate text-sm">
                      @{displayUser.username}
                    </p>
                  )}
                </div>
              </div>
              {showOwnProfile && (
                <>
                  <input
                    type="file"
                    className="hidden"
                    ref={avatarInputRef}
                    onChange={onAvatarChange}
                    accept="image/jpeg,image/png,image/webp,image/gif"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isUploadingAvatar}
                    onClick={() => avatarInputRef.current?.click()}
                    className="w-full shrink-0 @sm/profile-avatar:w-auto"
                  >
                    {isUploadingAvatar ? <Loader2 className="animate-spin" /> : <Camera />}
                    {isUploadingAvatar ? t.profile.uploading : t.profile.upload}
                  </Button>
                </>
              )}
            </div>

            {showOwnProfile ? (
              <div className="divide-y">
                <InfoRow label={t.profile.fullName} value={currentUser?.fullName || '—'} />
                <InfoRow label={t.profile.username} value={displayUser.username || '—'} />
                <InfoRow label={t.profile.email} value={currentUser?.email || '—'} />
                <InfoRow label={t.profile.phoneNumber} value={currentUser?.phoneNumber || '—'} />
                <InfoRow value={accessLabel} label={t.profile.role} />
              </div>
            ) : (
              <div className="divide-y">
                <InfoRow label={t.profile.fullName} value={displayUser.fullName || '—'} />
                <InfoRow label={t.profile.username} value={displayUser.username || '—'} />
                <InfoRow
                  label={t.profile.memberSince}
                  value={formatMemberSince(displayUser.createdAt, locale)}
                />
              </div>
            )}
          </CardContent>
        </Card>

        {showOwnProfile && currentUser && (
          <div className="flex flex-col gap-6">
            <Card className="order-1 h-fit">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ShieldCheck className="size-5" />
                  {t.profile.accountStatus}
                </CardTitle>
                <CardDescription>{t.profile.accountStatusDescription}</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="divide-y">
                  <InfoRow
                    label={t.profile.account}
                    value={
                      <Badge variant={currentUser.isActive ? 'success' : 'destructive'}>
                        {currentUser.isActive ? t.profile.active : t.profile.inactive}
                      </Badge>
                    }
                  />
                  <InfoRow
                    label={t.profile.emailVerification}
                    value={
                      <Badge variant={currentUser.isEmailVerified ? 'success' : 'secondary'}>
                        {currentUser.isEmailVerified ? t.profile.verified : t.profile.notVerified}
                      </Badge>
                    }
                  />
                  <InfoRow
                    label={t.profile.memberSince}
                    value={formatMemberSince(currentUser.createdAt, locale)}
                  />
                  <InfoRow
                    label={t.profile.signInMethod}
                    value={
                      [
                        currentUser.hasPassword && t.profile.password,
                        currentUser.hasGoogleAuth && 'Google',
                      ]
                        .filter(Boolean)
                        .join(', ') || t.profile.notSet
                    }
                  />
                </div>
              </CardContent>
            </Card>
            <Card className="order-2 h-fit">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <KeyRound className="size-5" />
                  {t.profile.password}
                </CardTitle>
                <CardDescription>
                  {currentUser.hasPassword
                    ? t.profile.passwordDescription
                    : t.profile.setPasswordDescription}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex justify-center">
                <ChangePasswordSheet hasPassword={currentUser.hasPassword} />
              </CardContent>
            </Card>
          </div>
        )}
      </div>

      {showOwnProfile && currentUser && (
        <EditProfileDialog
          open={isEditDialogOpen}
          currentUser={currentUser}
          onOpenChange={setIsEditDialogOpen}
          onProfileUpdated={({ username }) => {
            if (username === undefined) return;

            const nextIdentifier = username || currentUser.id;
            if (nextIdentifier !== identifier) {
              router.replace(`/${nextIdentifier}`);
            }
          }}
          onBeforeProfileRefresh={({ username }) => {
            if (username === undefined) return;

            const nextIdentifier = username || currentUser.id;
            if (nextIdentifier !== identifier) {
              setRedirectingFromIdentifier(identifier);
              queryClient.removeQueries({
                exact: true,
                queryKey: ['getProfileByIdentifier', identifier],
              });
              queryClient.removeQueries({
                exact: true,
                queryKey: ['getProfileByIdentifier', nextIdentifier],
              });
            }
          }}
        />
      )}
    </div>
  );
}
