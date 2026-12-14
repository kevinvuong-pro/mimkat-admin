'use client';

import { z } from 'zod';
import { toast } from 'sonner';
import { useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useParams, useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Edit, Camera, Loader2, KeyRound, UserRound, ShieldCheck } from 'lucide-react';

import {
  Form,
  FormItem,
  FormField,
  FormLabel,
  FormControl,
  FormMessage,
} from '@/components/ui/form';
import {
  Sheet,
  SheetTitle,
  SheetFooter,
  SheetHeader,
  SheetContent,
  SheetTrigger,
  SheetDescription,
} from '@/components/ui/sheet';
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  PASSWORD_COMPLEXITY_REGEX,
} from '@/lib/validation/password';
import type { Locale } from '@/types/i18n';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useI18n } from '@/providers/i18n-provider';
import { hasPermission } from '@/lib/auth/permissions';
import { PageHeader } from '@/components/ui/page-header';
import { ErrorState } from '@/components/ui/state-display';
import { getIntlLocale } from '@/lib/formatting/formatters';
import { getUserInitials, DEFAULT_AVATAR_URL } from '@/lib/utils';
import { User, ErrorResponse, ChangePasswordRequest } from '@/types';
import { EditProfileDialog } from '@/components/profile/edit-profile-dialog';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';
import { PasswordInput, PasswordRequirements } from '@/components/ui/password-input';
import { uploadAvatar, changePassword, getProfileByIdentifier } from '@/services/users';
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

function createPasswordSchema(
  hasPassword: boolean,
  messages: {
    pattern: string;
    mismatch: string;
    minLength: string;
    confirmRequired: string;
    currentRequired: string;
  },
) {
  return z
    .object({
      currentPassword: z.string().max(PASSWORD_MAX_LENGTH),
      confirmPassword: z.string().min(1, messages.confirmRequired).max(PASSWORD_MAX_LENGTH),
      newPassword: z
        .string()
        .min(PASSWORD_MIN_LENGTH, messages.minLength)
        .max(PASSWORD_MAX_LENGTH)
        .regex(PASSWORD_COMPLEXITY_REGEX, messages.pattern),
    })
    .refine((values) => values.newPassword === values.confirmPassword, {
      path: ['confirmPassword'],
      message: messages.mismatch,
    })
    .refine((values) => !hasPassword || values.currentPassword.length > 0, {
      path: ['currentPassword'],
      message: messages.currentRequired,
    });
}

export default function ProfilePage() {
  const router = useRouter();

  const { t, locale } = useI18n();

  const queryClient = useQueryClient();

  const avatarInputRef = useRef<HTMLInputElement>(null);

  const { identifier } = useParams<{ identifier: string }>();

  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isPasswordDialogOpen, setIsPasswordDialogOpen] = useState(false);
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
  const { mutate: savePassword, isPending: isChangingPassword } = useMutation({
    onError: (passwordError) => toast.error(passwordError.message),
    mutationFn: changePassword,
    onSuccess: () => {
      setIsPasswordDialogOpen(false);
      toast.success(t.profile.passwordChanged);
      queryClient.clear();
      router.replace('/login');
    },
  });

  const passwordForm = useForm<z.infer<ReturnType<typeof createPasswordSchema>>>({
    defaultValues: {
      newPassword: '',
      confirmPassword: '',
      currentPassword: '',
    },
    resolver: zodResolver(
      createPasswordSchema(currentUser?.hasPassword ?? false, {
        pattern: t.profile.passwordPattern,
        minLength: t.profile.passwordMinLength,
        mismatch: t.profile.passwordsDoNotMatch,
        confirmRequired: t.profile.confirmPasswordRequired,
        currentRequired: t.profile.currentPasswordRequired,
      }),
    ),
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

  const watchedNewPassword = useWatch({ name: 'newPassword', control: passwordForm.control }) ?? '';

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

  const onPasswordSubmit = (values: z.infer<ReturnType<typeof createPasswordSchema>>) => {
    const request: ChangePasswordRequest = {
      newPassword: values.newPassword,
      ...(currentUser?.hasPassword && { currentPassword: values.currentPassword }),
    };
    savePassword(request);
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
                <Sheet
                  open={isPasswordDialogOpen}
                  onOpenChange={(open) => {
                    if (!open && isChangingPassword) return;
                    if (open) {
                      passwordForm.reset({
                        newPassword: '',
                        confirmPassword: '',
                        currentPassword: '',
                      });
                    }
                    setIsPasswordDialogOpen(open);
                  }}
                >
                  <SheetTrigger asChild>
                    <Button type="button" variant="outline" className="w-full sm:w-auto">
                      <KeyRound />
                      {currentUser.hasPassword ? t.profile.changePassword : t.profile.setPassword}
                    </Button>
                  </SheetTrigger>
                  <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
                    <SheetHeader className="shrink-0 border-b px-4 py-4 pr-12 sm:px-6">
                      <SheetTitle className="text-base">
                        {currentUser.hasPassword ? t.profile.changePassword : t.profile.setPassword}
                      </SheetTitle>
                      <SheetDescription className="text-xs sm:text-sm">
                        {currentUser.hasPassword
                          ? t.profile.changePasswordDescription
                          : t.profile.setPasswordDescription}
                      </SheetDescription>
                    </SheetHeader>
                    <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
                      <Form {...passwordForm}>
                        <form
                          id="password-form"
                          className="space-y-4"
                          onSubmit={passwordForm.handleSubmit(onPasswordSubmit)}
                        >
                          {currentUser.hasPassword && (
                            <FormField
                              name="currentPassword"
                              control={passwordForm.control}
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>{t.profile.currentPassword}</FormLabel>
                                  <FormControl>
                                    <PasswordInput
                                      autoComplete="current-password"
                                      maxLength={PASSWORD_MAX_LENGTH}
                                      toggleLabel={t.home.togglePasswordVisibility}
                                      {...field}
                                    />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                          )}
                          <FormField
                            name="newPassword"
                            control={passwordForm.control}
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>{t.profile.newPassword}</FormLabel>
                                <FormControl>
                                  <PasswordInput
                                    autoComplete="new-password"
                                    maxLength={PASSWORD_MAX_LENGTH}
                                    toggleLabel={t.home.togglePasswordVisibility}
                                    {...field}
                                  />
                                </FormControl>
                                <PasswordRequirements
                                  password={watchedNewPassword}
                                  labels={{
                                    lower: t.shell.passwordReqLower,
                                    upper: t.shell.passwordReqUpper,
                                    length: t.shell.passwordReqLength,
                                    number: t.shell.passwordReqNumber,
                                  }}
                                />
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                          <FormField
                            name="confirmPassword"
                            control={passwordForm.control}
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>{t.profile.confirmNewPassword}</FormLabel>
                                <FormControl>
                                  <PasswordInput
                                    autoComplete="new-password"
                                    maxLength={PASSWORD_MAX_LENGTH}
                                    toggleLabel={t.home.togglePasswordVisibility}
                                    {...field}
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </form>
                      </Form>
                    </div>
                    <SheetFooter className="shrink-0 flex-row items-center justify-end gap-2 border-t px-4 py-3 sm:px-6">
                      <Button
                        type="button"
                        variant="outline"
                        disabled={isChangingPassword}
                        onClick={() => setIsPasswordDialogOpen(false)}
                      >
                        {t.profile.cancel}
                      </Button>
                      <Button type="submit" form="password-form" disabled={isChangingPassword}>
                        {isChangingPassword && <Loader2 className="animate-spin" />}
                        {currentUser.hasPassword ? t.profile.changePassword : t.profile.setPassword}
                      </Button>
                    </SheetFooter>
                  </SheetContent>
                </Sheet>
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
