'use client';

import { z } from 'zod';
import Link from 'next/link';
import { toast } from 'sonner';
import { useMutation } from '@tanstack/react-query';
import { Loader2, AlertCircle } from 'lucide-react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMemo, Suspense, useState, useEffect } from 'react';

import {
  Form,
  FormItem,
  FormField,
  FormLabel,
  FormControl,
  FormMessage,
} from '@/components/ui/form';
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  PASSWORD_COMPLEXITY_REGEX,
} from '@/lib/validation/password';
import { Button } from '@/components/ui/button';
import { resetPassword } from '@/services/auth';
import { useI18n } from '@/providers/i18n-provider';
import { AuthShell } from '../_components/auth-shell';
import { PasswordInput, PasswordRequirements } from '@/components/ui/password-input';

function ResetPasswordContent() {
  const { t } = useI18n();

  const router = useRouter();

  const searchParams = useSearchParams();

  const [isResetSuccess, setIsResetSuccess] = useState(false);

  const { mutate, isPending } = useMutation({ mutationFn: resetPassword });

  useEffect(() => {
    if (!isResetSuccess) return;
    const timer = setTimeout(() => router.replace('/login'), 3000);
    return () => clearTimeout(timer);
  }, [isResetSuccess, router]);

  const formSchema = useMemo(
    () =>
      z
        .object({
          confirmPassword: z.string().min(1, t.resetPassword.confirmPasswordRequired),
          password: z
            .string()
            .min(PASSWORD_MIN_LENGTH, t.resetPassword.passwordMinLength)
            .max(PASSWORD_MAX_LENGTH)
            .regex(PASSWORD_COMPLEXITY_REGEX, t.resetPassword.passwordPattern),
        })
        .refine((data) => data.password === data.confirmPassword, {
          path: ['confirmPassword'],
          message: t.resetPassword.passwordsDoNotMatch,
        }),
    [t],
  );

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      password: '',
      confirmPassword: '',
    },
  });

  const token = searchParams.get('token')?.trim() || '';

  const watchedPassword = useWatch({ name: 'password', control: form.control }) ?? '';

  const onSubmit = (values: z.infer<typeof formSchema>) => {
    if (!token) {
      toast.error(t.resetPassword.noToken);
      return;
    }

    mutate(
      {
        token,
        password: values.password,
      },
      {
        onError: (err) => toast.error(err.message),
        onSuccess: () => {
          form.reset();
          setIsResetSuccess(true);
          toast.success(t.resetPassword.passwordResetSuccess);
        },
      },
    );
  };

  if (!token) {
    return (
      <AuthShell title={t.resetPassword.title} description={t.resetPassword.description}>
        <div className="space-y-4 text-center">
          <div className="bg-destructive/10 mx-auto flex size-12 items-center justify-center rounded-full">
            <AlertCircle className="text-destructive size-6" />
          </div>
          <p className="text-muted-foreground text-sm">{t.resetPassword.noToken}</p>
          <Button asChild className="w-full">
            <Link href="/forgot-password">{t.login.forgotPassword}</Link>
          </Button>
          <Button asChild variant="outline" className="w-full">
            <Link href="/login">{t.resetPassword.login}</Link>
          </Button>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell title={t.resetPassword.title} description={t.resetPassword.description}>
      <Form {...form}>
        <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
          <FormField
            name="password"
            control={form.control}
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t.resetPassword.password}</FormLabel>
                <FormControl>
                  <PasswordInput
                    autoComplete="new-password"
                    maxLength={PASSWORD_MAX_LENGTH}
                    placeholder={t.resetPassword.password}
                    toggleLabel={t.home.togglePasswordVisibility}
                    {...field}
                  />
                </FormControl>
                <PasswordRequirements
                  password={watchedPassword}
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
            control={form.control}
            name="confirmPassword"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t.resetPassword.confirmPassword}</FormLabel>
                <FormControl>
                  <PasswordInput
                    autoComplete="new-password"
                    maxLength={PASSWORD_MAX_LENGTH}
                    placeholder={t.resetPassword.confirmPassword}
                    toggleLabel={t.home.togglePasswordVisibility}
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending && <Loader2 className="size-4 animate-spin" />}
            {t.resetPassword.submit}
          </Button>
        </form>
      </Form>

      <div className="border-t pt-4">
        <Button asChild variant="outline" className="w-full">
          <Link href="/login">{t.resetPassword.login}</Link>
        </Button>
      </div>
    </AuthShell>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="bg-background flex min-h-dvh w-full items-center justify-center p-6">
          <Loader2 className="text-primary h-8 w-8 animate-spin" />
        </div>
      }
    >
      <ResetPasswordContent />
    </Suspense>
  );
}
