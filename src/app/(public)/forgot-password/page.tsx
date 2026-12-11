'use client';

import { z } from 'zod';
import Link from 'next/link';
import { toast } from 'sonner';
import { useForm } from 'react-hook-form';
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

export default function ForgotPasswordPage() {
  const { t } = useI18n();

  const { mutate, isPending } = useMutation({ mutationFn: forgotPassword });

  const formSchema = z.object({
    email: z.string().email(t.forgotPassword.invalidEmail),
  });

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

          toast.success(t.forgotPassword.emailSentSuccess);
        },
      },
    );
  };

  return (
    <div className="bg-background flex min-h-dvh w-full items-center justify-center p-4 sm:p-6">
      <div className="mx-auto w-full max-w-md">
        <div className="border-border bg-card text-card-foreground space-y-6 rounded-lg border p-6 shadow-sm sm:p-8">
          <div className="space-y-2 text-center">
            <h1 className="text-2xl font-bold tracking-tight">{t.forgotPassword.title}</h1>
            <p className="text-muted-foreground text-sm">{t.forgotPassword.description}</p>
          </div>

          <Form {...form}>
            <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
              <FormField
                name="email"
                control={form.control}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t.forgotPassword.email}</FormLabel>
                    <FormControl>
                      <Input {...field} type="email" placeholder={t.forgotPassword.email} />
                    </FormControl>
                    <div className="min-h-[20px]">
                      <FormMessage />
                    </div>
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
        </div>
      </div>
    </div>
  );
}
