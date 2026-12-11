'use client';

import {
  X,
  Eye,
  Edit,
  Mail,
  Phone,
  AtSign,
  Camera,
  EyeOff,
  Loader2,
  Monitor,
  Calendar,
  KeyRound,
  UserRound,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import { z } from 'zod';
import Link from 'next/link';
import { toast } from 'sonner';
import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useParams, useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import {
  Form,
  FormItem,
  FormField,
  FormLabel,
  FormControl,
  FormMessage,
} from '@/components/ui/form';
import {
  Dialog,
  DialogTitle,
  DialogFooter,
  DialogHeader,
  DialogContent,
  DialogTrigger,
  DialogDescription,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { DEFAULT_AVATAR_URL } from '@/lib/utils';
import { Skeleton } from '@/components/ui/skeleton';
import { useI18n } from '@/providers/i18n-provider';
import { hasPermission } from '@/lib/auth/permissions';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState } from '@/components/ui/state-display';
import { User, ErrorResponse, ChangePasswordRequest } from '@/types';
import { EditProfileDialog } from '@/components/profile/edit-profile-dialog';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';
import { uploadAvatar, changePassword, getProfileByIdentifier } from '@/services/users';
import { PASSWORD_MIN_LENGTH, PASSWORD_COMPLEXITY_REGEX } from '@/lib/validation/password';
import { Card, CardTitle, CardHeader, CardContent, CardDescription } from '@/components/ui/card';

function InfoRow({
  icon,
  label,
  value,
}: {
  label: string;
  icon?: React.ReactNode;
  value: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1 border-b py-3 last:border-0 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <span className="text-muted-foreground inline-flex shrink-0 items-center gap-2 text-sm">
        {icon && <span className="text-muted-foreground/70">{icon}</span>}
        {label}
      </span>
      <span className="min-w-0 text-sm font-medium break-words sm:text-right">{value}</span>
    </div>
  );
}

function formatMemberSince(date: string | undefined, locale: string) {
  if (!date) return '—';

  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(new Date(date));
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
      currentPassword: z.string(),
      confirmPassword: z.string().min(1, messages.confirmRequired),
      newPassword: z
        .string()
        .min(PASSWORD_MIN_LENGTH, messages.minLength)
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

  const [showPasswords, setShowPasswords] = useState({
    next: false,
    confirm: false,
    current: false,
  });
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

  const accessLabel = hasPermission(currentUser?.permissions ?? [], '*', '*')
    ? t.profile.systemAdmin
    : (currentUser?.roles ?? [])
        .map(({ name }: { name: string }) => name.charAt(0).toUpperCase() + name.slice(1))
        .join(' & ');

  const isOwnProfile =
    currentUser?.id === identifier ||
    (Boolean(currentUser?.username) && identifier === currentUser?.username);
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
                <Skeleton className="size-16 rounded-full" />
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
        <Card>
          <CardContent className="py-4">
            <EmptyState
              icon={<X className="size-5" />}
              title={
                (error as null | ErrorResponse)?.statusCode === 404
                  ? t.profile.userNotFound
                  : t.profile.errorLoading
              }
            />
          </CardContent>
        </Card>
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

      {/* Profile Identity Hero Card */}
      <Card
        className={
          showOwnProfile && currentUser
            ? 'gap-0 overflow-hidden py-0'
            : 'mx-auto w-full max-w-2xl gap-0 overflow-hidden py-0'
        }
      >
        <div className="bg-primary/6 border-b px-5 py-5 sm:px-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-4">
              <div className="relative shrink-0">
                <Avatar className="ring-background size-16 rounded-2xl ring-2 sm:size-20">
                  <AvatarImage
                    alt={displayUser.fullName || t.profile.photo}
                    src={displayUser.avatar || DEFAULT_AVATAR_URL}
                  />
                  <AvatarFallback className="rounded-2xl text-lg font-medium">
                    {displayUser.fullName?.slice(0, 2) || <UserRound />}
                  </AvatarFallback>
                </Avatar>
                {showOwnProfile && (
                  <>
                    <input
                      type="file"
                      className="hidden"
                      ref={avatarInputRef}
                      onChange={onAvatarChange}
                      accept="image/jpeg,image/png,image/webp,image/gif"
                    />
                    <button
                      type="button"
                      title={t.profile.upload}
                      disabled={isUploadingAvatar}
                      aria-label={t.profile.upload}
                      onClick={() => avatarInputRef.current?.click()}
                      className="bg-background text-foreground hover:bg-accent border-border absolute -right-1.5 -bottom-1.5 flex size-7 items-center justify-center rounded-full border shadow-xs transition-colors disabled:opacity-50"
                    >
                      {isUploadingAvatar ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <Camera className="size-3.5" />
                      )}
                    </button>
                  </>
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="truncate text-lg font-semibold tracking-tight sm:text-xl">
                    {displayUser.fullName || displayUser.username || t.profile.photo}
                  </h2>
                  {showOwnProfile && currentUser && (
                    <Badge variant={currentUser.isActive ? 'success' : 'destructive'}>
                      {currentUser.isActive ? t.profile.active : t.profile.inactive}
                    </Badge>
                  )}
                </div>

                <div className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm">
                  {displayUser.username && (
                    <span className="truncate">@{displayUser.username}</span>
                  )}
                  {showOwnProfile && accessLabel && (
                    <span className="inline-flex items-center gap-1">
                      <ShieldCheck className="size-3.5" />
                      {accessLabel}
                    </span>
                  )}
                  {showOwnProfile && currentUser?.createdAt && (
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="size-3.5" />
                      {formatMemberSince(currentUser.createdAt, locale)}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {showOwnProfile && (
              <div className="flex shrink-0 items-center gap-2">
                <Button
                  size="sm"
                  type="button"
                  variant="outline"
                  className="w-full sm:w-auto"
                  onClick={() => setIsEditDialogOpen(true)}
                >
                  <Edit className="size-3.5" />
                  {t.profile.edit}
                </Button>
              </div>
            )}
          </div>
        </div>

        {showOwnProfile && currentUser && (
          <div className="grid divide-y lg:grid-cols-2 lg:divide-x lg:divide-y-0">
            <div className="p-5 sm:p-6">
              <div className="mb-3">
                <h3 className="text-sm font-semibold">{t.profile.contact}</h3>
                <p className="text-muted-foreground text-xs">{t.profile.contactDescription}</p>
              </div>
              <div className="divide-y">
                <InfoRow
                  label={t.profile.fullName}
                  value={currentUser.fullName || '—'}
                  icon={<UserRound className="size-4" />}
                />
                <InfoRow
                  label={t.profile.username}
                  icon={<AtSign className="size-4" />}
                  value={displayUser.username ? `@${displayUser.username}` : '—'}
                />
                <InfoRow
                  label={t.profile.email}
                  value={currentUser.email || '—'}
                  icon={<Mail className="size-4" />}
                />
                <InfoRow
                  label={t.profile.phoneNumber}
                  icon={<Phone className="size-4" />}
                  value={currentUser.phoneNumber || '—'}
                />
              </div>
            </div>

            <div className="p-5 sm:p-6">
              <div className="mb-3">
                <h3 className="text-sm font-semibold">{t.profile.accountStatus}</h3>
                <p className="text-muted-foreground text-xs">
                  {t.profile.accountStatusDescription}
                </p>
              </div>
              <div className="divide-y">
                <InfoRow
                  label={t.profile.emailVerification}
                  value={
                    <Badge variant={currentUser.isEmailVerified ? 'success' : 'warning'}>
                      {currentUser.isEmailVerified ? t.profile.verified : t.profile.notVerified}
                    </Badge>
                  }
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
                <div className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{t.profile.password}</p>
                    <p className="text-muted-foreground text-xs">
                      {currentUser.hasPassword
                        ? t.profile.passwordDescription
                        : t.profile.setPasswordDescription}
                    </p>
                  </div>
                  <Dialog
                    open={isPasswordDialogOpen}
                    onOpenChange={(open) => {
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
                    <DialogTrigger asChild>
                      <Button size="sm" type="button" variant="outline" className="shrink-0">
                        <KeyRound className="size-3.5" />
                        {currentUser.hasPassword ? t.profile.changePassword : t.profile.setPassword}
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>
                          {currentUser.hasPassword
                            ? t.profile.changePassword
                            : t.profile.setPassword}
                        </DialogTitle>
                        <DialogDescription>
                          {currentUser.hasPassword
                            ? t.profile.changePasswordDescription
                            : t.profile.setPasswordDescription}
                        </DialogDescription>
                      </DialogHeader>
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
                                    <div className="relative">
                                      <Input
                                        className="pr-10"
                                        autoComplete="current-password"
                                        type={showPasswords.current ? 'text' : 'password'}
                                        {...field}
                                      />
                                      <button
                                        type="button"
                                        aria-label={t.home.togglePasswordVisibility}
                                        className="text-muted-foreground hover:text-foreground absolute top-1/2 right-3 -translate-y-1/2 transition-colors"
                                        onClick={() =>
                                          setShowPasswords((prev) => ({
                                            ...prev,
                                            current: !prev.current,
                                          }))
                                        }
                                      >
                                        {showPasswords.current ? (
                                          <EyeOff className="size-4" />
                                        ) : (
                                          <Eye className="size-4" />
                                        )}
                                      </button>
                                    </div>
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
                                  <div className="relative">
                                    <Input
                                      className="pr-10"
                                      autoComplete="new-password"
                                      type={showPasswords.next ? 'text' : 'password'}
                                      {...field}
                                    />
                                    <button
                                      type="button"
                                      aria-label={t.home.togglePasswordVisibility}
                                      className="text-muted-foreground hover:text-foreground absolute top-1/2 right-3 -translate-y-1/2 transition-colors"
                                      onClick={() =>
                                        setShowPasswords((prev) => ({
                                          ...prev,
                                          next: !prev.next,
                                        }))
                                      }
                                    >
                                      {showPasswords.next ? (
                                        <EyeOff className="size-4" />
                                      ) : (
                                        <Eye className="size-4" />
                                      )}
                                    </button>
                                  </div>
                                </FormControl>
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
                                  <div className="relative">
                                    <Input
                                      className="pr-10"
                                      autoComplete="new-password"
                                      type={showPasswords.confirm ? 'text' : 'password'}
                                      {...field}
                                    />
                                    <button
                                      type="button"
                                      aria-label={t.home.togglePasswordVisibility}
                                      className="text-muted-foreground hover:text-foreground absolute top-1/2 right-3 -translate-y-1/2 transition-colors"
                                      onClick={() =>
                                        setShowPasswords((prev) => ({
                                          ...prev,
                                          confirm: !prev.confirm,
                                        }))
                                      }
                                    >
                                      {showPasswords.confirm ? (
                                        <EyeOff className="size-4" />
                                      ) : (
                                        <Eye className="size-4" />
                                      )}
                                    </button>
                                  </div>
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </form>
                      </Form>
                      <DialogFooter className="flex-col-reverse gap-2 sm:flex-row">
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
                          {currentUser.hasPassword
                            ? t.profile.changePassword
                            : t.profile.setPassword}
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                </div>
                <div className="flex items-center justify-between gap-3 pt-3.5">
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{t.shell.activeSessions}</p>
                    <p className="text-muted-foreground text-xs">{t.shell.activeSessionsDesc}</p>
                  </div>
                  <Button asChild size="sm" variant="ghost" className="shrink-0">
                    <Link href="/sessions" prefetch={false}>
                      <Monitor className="size-3.5" />
                      {t.shell.manageSessions}
                      <ArrowRight className="size-3.5" />
                    </Link>
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}
      </Card>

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
