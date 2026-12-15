'use client';

import { z } from 'zod';
import Link from 'next/link';
import { toast } from 'sonner';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { CheckCircle2 } from 'lucide-react';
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
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { forgotPassword } from '@/services/auth';
import { useI18n } from '@/providers/i18n-provider';
import { AuthShell } from '../_components/auth-shell';

export default function ForgotPasswordPage() {
  const { t } = useI18n();

  const [emailSent, setEmailSent] = useState(false);

  const { mutate, isPending } = useMutation({ mutationFn: forgotPassword });

  const formSchema = useMemo(
    () =>
      z.object({
        email: z.string().email(t.forgotPassword.invalidEmail),
      }),
    [t.forgotPassword.invalidEmail],
  );

  const form = useForm<z.infer<typeof formSchema>>({
    defaultValues: { email: '' },
    resolver: zodResolver(formSchema),
  });

  const onSubmit = (values: z.infer<typeof formSchema>) => {
    mutate(
      { email: values.email },
      {
        onError: (err) => toast.error(err.message),
        onSuccess: () => {
          form.reset();
          setEmailSent(true);

          toast.success(t.forgotPassword.emailSentSuccess);
        },
      },
    );
  };

  return (
    <AuthShell title={t.forgotPassword.title} description={t.forgotPassword.description}>
      {emailSent && (
        <div
          role="status"
          className="border-success/25 bg-success/10 text-success flex items-start gap-2.5 rounded-lg border p-3.5 text-xs leading-relaxed sm:text-sm"
        >
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
          <p>{t.shell.resetEmailSentBanner}</p>
        </div>
      )}
      <Form {...form}>
        <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
          <FormField
            name="email"
            control={form.control}
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t.forgotPassword.email}</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    type="email"
                    autoComplete="email"
                    placeholder={t.forgotPassword.email}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? t.forgotPassword.sending : t.forgotPassword.submit}
          </Button>
        </form>
      </Form>

      <div className="border-t pt-4">
        <Button asChild variant="outline" className="w-full">
          <Link href="/login">{t.forgotPassword.backToLogin}</Link>
        </Button>
      </div>
    </AuthShell>
  );
}
