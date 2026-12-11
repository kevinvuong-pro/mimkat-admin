'use client';

import { z } from 'zod';
import Link from 'next/link';
import { toast } from 'sonner';
import { useForm } from 'react-hook-form';
import { useMutation } from '@tanstack/react-query';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Suspense, useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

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
import { resetPassword } from '@/services/auth';
import { useI18n } from '@/providers/i18n-provider';

function ResetPasswordContent() {
  const { t } = useI18n();

  const router = useRouter();

  const searchParams = useSearchParams();

  const [showPassword, setShowPassword] = useState({
    new: false,
    confirm: false,
  });
  const [isResetSuccess, setIsResetSuccess] = useState(false);

  const { mutate, isPending } = useMutation({ mutationFn: resetPassword });

  useEffect(() => {
    if (!isResetSuccess) return;
    const timer = setTimeout(() => router.replace('/login'), 3000);
    return () => clearTimeout(timer);
  }, [isResetSuccess, router]);

  const formSchema = z
    .object({
      confirmPassword: z.string().min(1, t.resetPassword.confirmPasswordRequired),
      password: z
        .string()
        .min(8, t.resetPassword.passwordMinLength)
        .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, t.resetPassword.passwordPattern),
    })
    .refine((data) => data.password === data.confirmPassword, {
      path: ['confirmPassword'],
      message: t.resetPassword.passwordsDoNotMatch,
    });

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      password: '',
      confirmPassword: '',
    },
  });

  const onSubmit = (values: z.infer<typeof formSchema>) => {
    const token = searchParams.get('token');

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

  return (
    <div className="bg-background flex min-h-dvh w-full items-center justify-center p-4 sm:p-6">
      <div className="mx-auto w-full max-w-md">
        <div className="border-border bg-card text-card-foreground space-y-6 rounded-lg border p-6 shadow-sm sm:p-8">
          <div className="space-y-2 text-center">
            <h1 className="text-2xl font-bold tracking-tight">{t.resetPassword.title}</h1>
            <p className="text-muted-foreground text-sm">{t.resetPassword.description}</p>
          </div>

          <Form {...form}>
            <form className="space-y-1" onSubmit={form.handleSubmit(onSubmit)}>
              <FormField
                name="password"
                control={form.control}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t.resetPassword.password}</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <Input
                          {...field}
                          className="pr-10"
                          placeholder={t.resetPassword.password}
                          type={showPassword.new ? 'text' : 'password'}
                        />
                        <button
                          type="button"
                          aria-label={t.home.togglePasswordVisibility}
                          className="text-muted-foreground hover:text-foreground absolute top-1/2 right-3 -translate-y-1/2 transition-colors"
                          onClick={() =>
                            setShowPassword((prev) => ({
                              ...prev,
                              new: !prev.new,
                            }))
                          }
                        >
                          {showPassword.new ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </FormControl>
                    <div className="min-h-[20px]">
                      <FormMessage />
                    </div>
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
                      <div className="relative">
                        <Input
                          {...field}
                          className="pr-10"
                          placeholder={t.resetPassword.confirmPassword}
                          type={showPassword.confirm ? 'text' : 'password'}
                        />
                        <button
                          type="button"
                          aria-label={t.home.togglePasswordVisibility}
                          className="text-muted-foreground hover:text-foreground absolute top-1/2 right-3 -translate-y-1/2 transition-colors"
                          onClick={() =>
                            setShowPassword((prev) => ({
                              ...prev,
                              confirm: !prev.confirm,
                            }))
                          }
                        >
                          {showPassword.confirm ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </FormControl>
                    <div className="min-h-[20px]">
                      <FormMessage />
                    </div>
                  </FormItem>
                )}
              />
              <Button type="submit" className="w-full" disabled={isPending}>
                {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : t.resetPassword.submit}
              </Button>
            </form>
          </Form>

          <div className="border-t pt-4">
            <Button asChild variant="outline" className="w-full">
              <Link href="/login">{t.resetPassword.login}</Link>
            </Button>
          </div>
        </div>
      </div>
    </div>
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
