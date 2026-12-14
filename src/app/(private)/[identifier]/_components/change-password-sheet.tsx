'use client';

import { z } from 'zod';
import { toast } from 'sonner';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, KeyRound } from 'lucide-react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';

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
import { Button } from '@/components/ui/button';
import { ChangePasswordRequest } from '@/types';
import { changePassword } from '@/services/users';
import { useI18n } from '@/providers/i18n-provider';
import { PasswordInput, PasswordRequirements } from '@/components/ui/password-input';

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

export function ChangePasswordSheet({ hasPassword }: { hasPassword: boolean }) {
  const router = useRouter();

  const { t } = useI18n();

  const queryClient = useQueryClient();

  const [open, setOpen] = useState(false);

  const { mutate: savePassword, isPending: isChangingPassword } = useMutation({
    onError: (passwordError) => toast.error(passwordError.message),
    mutationFn: changePassword,
    onSuccess: () => {
      setOpen(false);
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
      createPasswordSchema(hasPassword, {
        pattern: t.profile.passwordPattern,
        minLength: t.profile.passwordMinLength,
        mismatch: t.profile.passwordsDoNotMatch,
        confirmRequired: t.profile.confirmPasswordRequired,
        currentRequired: t.profile.currentPasswordRequired,
      }),
    ),
  });

  const watchedNewPassword = useWatch({ name: 'newPassword', control: passwordForm.control }) ?? '';

  const onPasswordSubmit = (values: z.infer<ReturnType<typeof createPasswordSchema>>) => {
    const request: ChangePasswordRequest = {
      newPassword: values.newPassword,
      ...(hasPassword && { currentPassword: values.currentPassword }),
    };
    savePassword(request);
  };

  const title = hasPassword ? t.profile.changePassword : t.profile.setPassword;

  return (
    <Sheet
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && isChangingPassword) return;
        if (nextOpen) {
          passwordForm.reset({
            newPassword: '',
            confirmPassword: '',
            currentPassword: '',
          });
        }
        setOpen(nextOpen);
      }}
    >
      <SheetTrigger asChild>
        <Button type="button" variant="outline" className="w-full sm:w-auto">
          <KeyRound />
          {title}
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
        <SheetHeader className="shrink-0 border-b px-4 py-4 pr-12 sm:px-6">
          <SheetTitle className="text-base">{title}</SheetTitle>
          <SheetDescription className="text-xs sm:text-sm">
            {hasPassword ? t.profile.changePasswordDescription : t.profile.setPasswordDescription}
          </SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
          <Form {...passwordForm}>
            <form
              id="password-form"
              className="space-y-4"
              onSubmit={passwordForm.handleSubmit(onPasswordSubmit)}
            >
              {hasPassword && (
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
            onClick={() => setOpen(false)}
          >
            {t.profile.cancel}
          </Button>
          <Button type="submit" form="password-form" disabled={isChangingPassword}>
            {isChangingPassword && <Loader2 className="animate-spin" />}
            {title}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
