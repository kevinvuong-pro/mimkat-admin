'use client';

import { z } from 'zod';
import Link from 'next/link';
import { toast } from 'sonner';
import { useForm } from 'react-hook-form';
import { Eye, EyeOff } from 'lucide-react';
import { useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import { zodResolver } from '@hookform/resolvers/zod';

import {
  Form,
  FormItem,
  FormField,
  FormLabel,
  FormControl,
  FormMessage,
} from '@/components/ui/form';
import { login } from '@/services/auth';
import { useI18n } from '@/context/i18n';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { setTokens } from '@/lib/auth/auth-token-storage';

export function LoginForm() {
  const { t } = useI18n();
  const searchParams = useSearchParams();
  const { mutate, isPending } = useMutation({ mutationFn: login });
  const [showPassword, setShowPassword] = useState(false);

  const FormSchema = z.object({
    email: z.string().email(t.login.invalidEmail),
    password: z.string().min(1, t.login.passwordRequired),
  });

  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.slice(1));
    const accessToken = params.get('accessToken');
    const refreshToken = params.get('refreshToken');

    if (accessToken && refreshToken) {
      setTokens(accessToken, refreshToken, true);
      window.history.replaceState(null, '', window.location.pathname);
      window.location.replace('/home');
    }
  }, []);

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
        let targetPath = '/home';
        if (rawRedirect && /^\/(?![\\/])/.test(rawRedirect)) {
          try {
            const parsed = new URL(rawRedirect, window.location.origin);
            if (parsed.origin === window.location.origin) {
              targetPath = `${parsed.pathname}${parsed.search}${parsed.hash}`;
            }
          } catch {
            targetPath = '/home';
          }
        }
        window.location.href = targetPath;
      },
    });
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t.login.email}</FormLabel>
              <FormControl>
                <Input
                  id="email"
                  type="email"
                  placeholder={t.login.email}
                  autoComplete="email"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="password"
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
                    type={showPassword ? 'text' : 'password'}
                    placeholder={t.login.password}
                    autoComplete="current-password"
                    {...field}
                  />
                  <button
                    type="button"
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
        <Button className="w-full" type="submit" disabled={isPending}>
          {t.login.submit}
        </Button>
      </form>
    </Form>
  );
}
