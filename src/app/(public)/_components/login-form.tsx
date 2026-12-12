'use client';

import { z } from 'zod';
import Link from 'next/link';
import { toast } from 'sonner';
import { useForm } from 'react-hook-form';
import { useSearchParams } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRef, useMemo, useState, useEffect } from 'react';

import {
  Form,
  FormItem,
  FormField,
  FormLabel,
  FormControl,
  FormMessage,
} from '@/components/ui/form';
import { login } from '@/services/auth';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { resolveSameOriginPath } from '@/lib/utils';
import { useI18n } from '@/providers/i18n-provider';

export function LoginForm() {
  const { t } = useI18n();

  const searchParams = useSearchParams();

  const [showPassword, setShowPassword] = useState(false);
  const shownOAuthErrorRef = useRef<null | string>(null);

  const { mutate, isPending } = useMutation({ mutationFn: login });

  const oauthError = searchParams.get('error');
  useEffect(() => {
    if (oauthError && shownOAuthErrorRef.current !== oauthError) {
      shownOAuthErrorRef.current = oauthError;
      toast.error(t.accessControl.somethingWentWrong);
    }
  }, [oauthError, t.accessControl.somethingWentWrong]);

  const FormSchema = useMemo(
    () =>
      z.object({
        email: z.string().email(t.login.invalidEmail),
        password: z.string().min(1, t.login.passwordRequired),
      }),
    [t.login.invalidEmail, t.login.passwordRequired],
  );

  const form = useForm<z.infer<typeof FormSchema>>({
    resolver: zodResolver(FormSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const onSubmit = async (data: z.infer<typeof FormSchema>) => {
    mutate(data, {
      onError: (err) => toast.error(err.message),
      onSuccess: () => {
        form.reset();
        const rawRedirect = searchParams.get('redirect');
        const safeRedirect =
          rawRedirect && /^\/(?![\\/])/.test(rawRedirect)
            ? resolveSameOriginPath(rawRedirect)
            : null;
        window.location.href = safeRedirect ?? '/home';
      },
    });
  };

  return (
    <Form {...form}>
      <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
        <FormField
          name="email"
          control={form.control}
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t.login.email}</FormLabel>
              <FormControl>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder={t.login.email}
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
              <div className="flex items-center justify-between">
                <FormLabel>{t.login.password}</FormLabel>
                <Link href="/forgot-password" className="text-primary text-sm hover:underline">
                  {t.login.forgotPassword}
                </Link>
              </div>
              <FormControl>
                <div className="relative">
                  <Input
                    id="password"
                    className="pr-10"
                    placeholder={t.login.password}
                    autoComplete="current-password"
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
        <Button type="submit" className="w-full" disabled={isPending}>
          {isPending && <Loader2 className="size-4 animate-spin" />}
          {t.login.submit}
        </Button>
      </form>
    </Form>
  );
}
