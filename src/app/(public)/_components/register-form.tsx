'use client';

import { z } from 'zod';
import Link from 'next/link';
import { toast } from 'sonner';
import { useMemo, useState, useEffect } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, Circle, EyeOff, Loader2, CheckCircle2 } from 'lucide-react';

import {
  Form,
  FormItem,
  FormField,
  FormLabel,
  FormControl,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/providers/i18n-provider';
import { register, resendVerification } from '@/services/auth';
import {
  PASSWORD_MIN_LENGTH,
  PASSWORD_COMPLEXITY_REGEX,
  getPasswordRequirementChecks,
} from '@/lib/validation/password';

export function RegisterForm() {
  const { t } = useI18n();

  const [countdown, setCountdown] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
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
  const passwordChecks = getPasswordRequirementChecks(watchedPassword, {
    length: t.shell.passwordReqLength,
    upper: t.shell.passwordReqUpper,
    lower: t.shell.passwordReqLower,
    number: t.shell.passwordReqNumber,
  });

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
        onSuccess: () => {
          form.reset();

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
                <div className="relative">
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    placeholder={t.register.email}
                    {...field}
                  />
                </div>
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
                <div className="relative">
                  <Input
                    id="password"
                    className="pr-10"
                    autoComplete="new-password"
                    placeholder={t.register.password}
                    type={showPassword ? 'text' : 'password'}
                    {...field}
                  />
                  <button
                    type="button"
                    aria-label={t.home.togglePasswordVisibility}
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="text-muted-foreground hover:text-foreground absolute top-1/2 right-3 -translate-y-1/2 transition-colors"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </FormControl>
              <ul className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                {passwordChecks.map(({ met, label }) => (
                  <li
                    key={label}
                    className={`flex items-center gap-1.5 ${
                      met ? 'text-success' : 'text-muted-foreground'
                    }`}
                  >
                    {met ? (
                      <CheckCircle2 className="size-3.5 shrink-0" />
                    ) : (
                      <Circle className="size-3.5 shrink-0 opacity-50" />
                    )}
                    <span>{label}</span>
                  </li>
                ))}
              </ul>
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
                <div className="relative">
                  <Input
                    className="pr-10"
                    id="confirmPassword"
                    autoComplete="new-password"
                    placeholder={t.register.confirmPassword}
                    type={showPassword ? 'text' : 'password'}
                    {...field}
                  />
                  <button
                    type="button"
                    aria-label={t.home.togglePasswordVisibility}
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="text-muted-foreground hover:text-foreground absolute top-1/2 right-3 -translate-y-1/2 transition-colors"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit" className="w-full" disabled={isRegisterPending}>
          {isRegisterPending ? <Loader2 className="h-4 w-4 animate-spin" /> : t.register.submit}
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
