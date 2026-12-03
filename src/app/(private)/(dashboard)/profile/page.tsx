'use client';

import { z } from 'zod';
import { toast } from 'sonner';
import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useRouter } from 'next/navigation';
import { zodResolver } from '@hookform/resolvers/zod';
import { hasPermission } from '@/lib/auth/permissions';
import { useMutation, useQueryClient } from '@tanstack/react-query';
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
  Dialog,
  DialogTitle,
  DialogFooter,
  DialogHeader,
  DialogContent,
  DialogTrigger,
  DialogDescription,
} from '@/components/ui/dialog';
import { CurrentUser } from '@/types';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { uploadAvatar, updateProfile, changePassword } from '@/services/users';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';
import { Card, CardTitle, CardHeader, CardContent, CardDescription } from '@/components/ui/card';

const phonePattern = /^[0-9+\-\s()]*$/;
const usernamePattern = /^[a-zA-Z0-9]([._](?![._])|[a-zA-Z0-9]){1,18}[a-zA-Z0-9]$/;

const profileSchema = z.object({
  fullName: z.string().trim().max(100, 'Full name must not exceed 100 characters'),
  username: z
    .string()
    .trim()
    .refine(
      (value) => !value || (value.length >= 3 && value.length <= 20 && usernamePattern.test(value)),
      {
        message: 'Username must be 3-20 characters and use letters, numbers, dots, or underscores',
      },
    ),
  phoneNumber: z
    .string()
    .trim()
    .refine(
      (value) => !value || (value.length >= 10 && value.length <= 20 && phonePattern.test(value)),
      { message: 'Enter a valid phone number (10-20 characters)' },
    ),
});

const passwordSchema = (hasPassword: boolean) =>
  z
    .object({
      currentPassword: z.string(),
      newPassword: z
        .string()
        .min(8, 'Password must be at least 8 characters')
        .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, 'Include uppercase, lowercase, and a number'),
      confirmPassword: z.string().min(1, 'Please confirm your new password'),
    })
    .refine((values) => values.newPassword === values.confirmPassword, {
      path: ['confirmPassword'],
      message: 'Passwords do not match',
    })
    .refine((values) => !hasPassword || values.currentPassword.length > 0, {
      path: ['currentPassword'],
      message: 'Current password is required',
    });

type ProfileFormValues = z.infer<typeof profileSchema>;
type PasswordFormValues = z.infer<ReturnType<typeof passwordSchema>>;

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1 border-b py-3 last:border-0 sm:flex-row sm:items-center sm:justify-between">
      <span className="text-muted-foreground text-sm">{label}</span>
      <span className="text-sm font-medium">{value}</span>
    </div>
  );
}

export default function ProfilePage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [profileDialogOpen, setProfileDialogOpen] = useState(false);
  const [passwordDialogOpen, setPasswordDialogOpen] = useState(false);
  const currentUser = useCurrentUserStore((state) => state.currentUser);

  const accessLabel = hasPermission(currentUser?.permissions ?? [], '*', '*')
    ? 'System admin'
    : currentUser?.roles
        .map(({ name }) => name.charAt(0).toUpperCase() + name.slice(1))
        .join(' & ');

  const profileForm = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      fullName: currentUser?.fullName ?? '',
      username: currentUser?.username ?? '',
      phoneNumber: currentUser?.phoneNumber ?? '',
    },
  });

  const passwordForm = useForm<PasswordFormValues>({
    resolver: zodResolver(passwordSchema(currentUser?.hasPassword ?? false)),
    defaultValues: {
      newPassword: '',
      currentPassword: '',
      confirmPassword: '',
    },
  });

  const refreshCurrentUser = async () => {
    await queryClient.invalidateQueries({ queryKey: ['getMe'] });
  };

  const { mutate: saveProfile, isPending: isSavingProfile } = useMutation({
    mutationFn: updateProfile,
    onSuccess: async () => {
      await refreshCurrentUser();
      setProfileDialogOpen(false);
      toast.success('Profile updated successfully');
    },
    onError: (error) => toast.error(error.message),
  });

  const { mutate: saveAvatar, isPending: isUploadingAvatar } = useMutation({
    mutationFn: uploadAvatar,
    onSuccess: async () => {
      await refreshCurrentUser();
      toast.success('Profile photo updated successfully');
    },
    onError: (error) => toast.error(error.message),
  });

  const { mutate: savePassword, isPending: isChangingPassword } = useMutation({
    mutationFn: changePassword,
    onSuccess: () => {
      setPasswordDialogOpen(false);
      toast.success('Password changed successfully. Please sign in again.');
      router.replace('/login');
    },
    onError: (error) => toast.error(error.message),
  });

  const onProfileSubmit = (values: ProfileFormValues) => {
    saveProfile({
      ...(values.fullName && { fullName: values.fullName }),
      ...(values.username && { username: values.username }),
      ...(values.phoneNumber && { phoneNumber: values.phoneNumber }),
    });
  };

  const onAvatarChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (!allowedTypes.includes(file.type)) {
      toast.error('Choose a JPG, PNG, WebP, or GIF image');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image must be 5 MB or smaller');
      return;
    }

    saveAvatar({ file });
  };

  const onPasswordSubmit = (values: PasswordFormValues) => {
    savePassword({
      newPassword: values.newPassword,
      ...(currentUser?.hasPassword && { currentPassword: values.currentPassword }),
    });
  };

  return (
    <main className="@container/main flex w-full max-w-full min-w-0 flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Profile</h1>
        <p className="text-muted-foreground text-sm">
          Manage your personal information, account status, and password.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2 lg:items-stretch">
        <Card className="order-1 lg:order-none lg:col-start-1 lg:row-start-1">
          <CardHeader>
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-2">
                <CardTitle>Contact information</CardTitle>
                <CardDescription>Your profile and contact details.</CardDescription>
              </div>
              <Dialog
                open={profileDialogOpen}
                onOpenChange={(open) => {
                  if (open) {
                    profileForm.reset({
                      fullName: currentUser?.fullName ?? '',
                      username: currentUser?.username ?? '',
                      phoneNumber: currentUser?.phoneNumber ?? '',
                    });
                  }
                  setProfileDialogOpen(open);
                }}
              >
                <DialogTrigger asChild>
                  <Button type="button" variant="outline">
                    <Edit />
                    Edit
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Edit contact information</DialogTitle>
                    <DialogDescription>
                      Update the information associated with your account.
                    </DialogDescription>
                  </DialogHeader>
                  <Form {...profileForm}>
                    <form
                      id="profile-form"
                      className="space-y-4"
                      onSubmit={profileForm.handleSubmit(onProfileSubmit)}
                    >
                      <FormField
                        control={profileForm.control}
                        name="fullName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Full name</FormLabel>
                            <FormControl>
                              <Input autoComplete="name" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={profileForm.control}
                        name="username"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Username</FormLabel>
                            <FormControl>
                              <Input autoComplete="username" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={profileForm.control}
                        name="phoneNumber"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Phone number</FormLabel>
                            <FormControl>
                              <Input autoComplete="tel" type="tel" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </form>
                  </Form>
                  <DialogFooter>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={isSavingProfile}
                      onClick={() => setProfileDialogOpen(false)}
                    >
                      Cancel
                    </Button>
                    <Button type="submit" form="profile-form" disabled={isSavingProfile}>
                      {isSavingProfile && <Loader2 className="animate-spin" />}
                      Save changes
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>
          </CardHeader>
          <CardContent>
            <div className="mb-6 flex flex-col gap-4 rounded-lg border p-4 sm:flex-row sm:items-center">
              <Avatar className="size-20 rounded-xl">
                <AvatarImage
                  src={currentUser?.avatar || '/images/default-avatar.png'}
                  alt={currentUser?.fullName || 'Profile photo'}
                />
                <AvatarFallback className="rounded-xl">
                  {currentUser?.fullName?.slice(0, 2) || <UserRound />}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1">
                <p className="font-medium">{currentUser?.fullName || 'Your profile photo'}</p>
                {currentUser?.username && (
                  <p className="text-muted-foreground truncate text-sm">@{currentUser.username}</p>
                )}
              </div>
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="hidden"
                onChange={onAvatarChange}
              />
              <Button
                type="button"
                variant="outline"
                disabled={isUploadingAvatar}
                onClick={() => avatarInputRef.current?.click()}
              >
                {isUploadingAvatar ? <Loader2 className="animate-spin" /> : <Camera />}
                {isUploadingAvatar ? 'Uploading...' : 'Update photo'}
              </Button>
            </div>

            <div className="divide-y">
              <InfoRow label="Full name" value={currentUser?.fullName || '—'} />
              <InfoRow label="Email" value={currentUser?.email || '—'} />
              <InfoRow label="Role" value={accessLabel} />
              <InfoRow label="Phone number" value={currentUser?.phoneNumber || '—'} />
            </div>
          </CardContent>
        </Card>

        <div className="order-2 flex flex-col gap-6 lg:order-none lg:col-start-2 lg:row-start-1 lg:h-full">
          <Card className="order-2 flex-1">
            <CardHeader>
              <div className="flex items-center justify-between gap-4">
                <div className="space-y-2">
                  <CardTitle className="flex items-center gap-2">
                    <KeyRound className="size-5" />
                    Password
                  </CardTitle>
                  <CardDescription>
                    {currentUser?.hasPassword
                      ? 'Keep your account secure by updating your password.'
                      : 'Add a password to sign in with your email and password.'}
                  </CardDescription>
                </div>
                <Dialog
                  open={passwordDialogOpen}
                  onOpenChange={(open) => {
                    if (open) {
                      passwordForm.reset({
                        currentPassword: '',
                        newPassword: '',
                        confirmPassword: '',
                      });
                    }
                    setPasswordDialogOpen(open);
                  }}
                >
                  <DialogTrigger asChild>
                    <Button type="button" variant="outline">
                      <KeyRound />
                      {currentUser?.hasPassword ? 'Change password' : 'Set password'}
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>
                        {currentUser?.hasPassword ? 'Change password' : 'Set password'}
                      </DialogTitle>
                      <DialogDescription>
                        {currentUser?.hasPassword
                          ? 'Enter your current password and choose a new one.'
                          : 'Choose a password with at least 8 characters, including uppercase, lowercase, and a number.'}
                      </DialogDescription>
                    </DialogHeader>
                    <Form {...passwordForm}>
                      <form
                        id="password-form"
                        className="space-y-4"
                        onSubmit={passwordForm.handleSubmit(onPasswordSubmit)}
                      >
                        {currentUser?.hasPassword && (
                          <FormField
                            control={passwordForm.control}
                            name="currentPassword"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Current password</FormLabel>
                                <FormControl>
                                  <Input
                                    type="password"
                                    autoComplete="current-password"
                                    {...field}
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        )}
                        <FormField
                          control={passwordForm.control}
                          name="newPassword"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>New password</FormLabel>
                              <FormControl>
                                <Input type="password" autoComplete="new-password" {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={passwordForm.control}
                          name="confirmPassword"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Confirm new password</FormLabel>
                              <FormControl>
                                <Input type="password" autoComplete="new-password" {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </form>
                    </Form>
                    <DialogFooter>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={isChangingPassword}
                        onClick={() => setPasswordDialogOpen(false)}
                      >
                        Cancel
                      </Button>
                      <Button type="submit" form="password-form" disabled={isChangingPassword}>
                        {isChangingPassword && <Loader2 className="animate-spin" />}
                        {currentUser?.hasPassword ? 'Change password' : 'Set password'}
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </div>
            </CardHeader>
          </Card>
          <Card className="order-1 h-fit">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="size-5" />
                Account status
              </CardTitle>
              <CardDescription>Security and contact verification for your account.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="divide-y">
                <InfoRow
                  label="Account"
                  value={
                    <Badge variant={currentUser?.isActive ? 'default' : 'destructive'}>
                      {currentUser?.isActive ? 'Active' : 'Inactive'}
                    </Badge>
                  }
                />
                <InfoRow
                  label="Email verification"
                  value={
                    <Badge variant={currentUser?.isEmailVerified ? 'default' : 'secondary'}>
                      {currentUser?.isEmailVerified ? 'Verified' : 'Not verified'}
                    </Badge>
                  }
                />
                <InfoRow
                  label="Sign-in method"
                  value={
                    [currentUser?.hasPassword && 'Password', currentUser?.hasGoogleAuth && 'Google']
                      .filter(Boolean)
                      .join(', ') || 'Not set'
                  }
                />
                <InfoRow label="Member since" value={formatDate(currentUser)} />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </main>
  );
}

function formatDate(user?: CurrentUser) {
  if (!user?.createdAt) return '—';

  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(
    new Date(user.createdAt),
  );
}
