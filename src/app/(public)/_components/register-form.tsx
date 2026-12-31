'use client';

import { z } from 'zod';
import Link from 'next/link';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import { useForm, useWatch } from 'react-hook-form';
import { useMemo, useState, useEffect } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';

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
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/providers/i18n-provider';
import { register, resendVerification } from '@/services/auth';
import { PasswordInput, PasswordRequirements } from '@/components/ui/password-input';

export function RegisterForm() {
  const { t } = useI18n();

  const router = useRouter();

  const [countdown, setCountdown] = useState(0);
  const [registeredEmail, setRegisteredEmail] = useState('');

  const { mutate: registerMutate, isPending: isRegisterPending } = useMutation({
    mutationFn: register,
  });
  const { mutate: resendVerificationMutate, isPending: isResendVerificationPending } = useMutation({
    mutationFn: resendVerification,
  });

  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);

      return () => clearTimeout(timer);
    }
  }, [countdown]);

  const FormSchema = useMemo(
    () =>
      z
        .object({
          confirmPassword: z.string().min(1, t.register.confirmPasswordRequired),
          email: z.string().min(1, t.register.emailRequired).email(t.register.emailInvalid),
          password: z
            .string()
            .min(PASSWORD_MIN_LENGTH, t.register.passwordMinLength)
            .max(PASSWORD_MAX_LENGTH)
            .regex(PASSWORD_COMPLEXITY_REGEX, t.resetPassword.passwordPattern),
        })
        .refine((data) => data.password === data.confirmPassword, {
          path: ['confirmPassword'],
          message: t.register.passwordsDoNotMatch,
        }),
    [t],
  );

  const form = useForm<z.infer<typeof FormSchema>>({
    resolver: zodResolver(FormSchema),
    defaultValues: {
      email: '',
      password: '',
      confirmPassword: '',
    },
  });

  const watchedPassword = useWatch({ name: 'password', control: form.control }) ?? '';

  const formatTime = (seconds: number) => {
    const secs = seconds % 60;
    const mins = Math.floor(seconds / 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const onSubmit = async (data: z.infer<typeof FormSchema>) => {
    registerMutate(
      { email: data.email, password: data.password },
      {
        onError: (err) => toast.error(err.message),
        onSuccess: (res) => {
          form.reset();

          if (res?.requiresEmailVerification === false) {
            toast.success(t.register.successMessageNoVerification);
            router.push('/login');
            return;
          }

          setCountdown(300);
          setRegisteredEmail(data.email);

          toast.success(t.register.successMessage);
        },
      },
    );
  };

  const handleResendVerification = async () => {
    resendVerificationMutate(
      { email: registeredEmail },
      {
        onError: (err) => toast.error(err.message),
        onSuccess: () => {
          setCountdown(300);
          toast.success(t.register.resendSuccess);
        },
      },
    );
  };

  return (
    <Form {...form}>
      <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
        <FormField
          name="email"
          control={form.control}
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t.register.email}</FormLabel>
              <FormControl>
                <Input
                  type="email"
                  autoComplete="email"
                  placeholder={t.register.email}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          name="password"
          control={form.control}
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t.register.password}</FormLabel>
              <FormControl>
                <PasswordInput
                  autoComplete="new-password"
                  maxLength={PASSWORD_MAX_LENGTH}
                  placeholder={t.register.password}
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
              <FormLabel>{t.register.confirmPassword}</FormLabel>
              <FormControl>
                <PasswordInput
                  autoComplete="new-password"
                  maxLength={PASSWORD_MAX_LENGTH}
                  placeholder={t.register.confirmPassword}
                  toggleLabel={t.home.togglePasswordVisibility}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit" className="w-full" disabled={isRegisterPending}>
          {isRegisterPending && <Loader2 className="size-4 animate-spin" />}
          {t.register.submit}
        </Button>

        {Boolean(registeredEmail) && (
          <div className="space-y-2">
            <p className="text-muted-foreground text-center text-sm">
              {t.register.didNotReceiveEmail}
            </p>
            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={handleResendVerification}
              disabled={countdown > 0 || isResendVerificationPending}
            >
              {isResendVerificationPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : countdown > 0 ? (
                `${t.register.resendVerification} (${formatTime(countdown)})`
              ) : (
                t.register.resendVerification
              )}
            </Button>
          </div>
        )}

        <div className="border-t pt-4 text-center">
          <p className="text-muted-foreground text-sm">
            {t.register.alreadyHaveAccount}{' '}
            <Link href="/login" className="text-primary font-medium hover:underline">
              {t.register.login}
            </Link>
          </p>
        </div>
      </form>
    </Form>
  );
}
