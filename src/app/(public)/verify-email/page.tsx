'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Suspense, useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Mail, Loader2, XCircle, CheckCircle2 } from 'lucide-react';

import { verifyEmail } from '@/services/auth';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/providers/i18n-provider';

function VerifyEmailContent() {
  const { t } = useI18n();

  const router = useRouter();

  const searchParams = useSearchParams();

  const [countdown, setCountdown] = useState(10);

  const { error, isLoading, isSuccess } = useQuery({
    retry: false,
    staleTime: Infinity,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
    enabled: Boolean(searchParams.get('token')),
    queryKey: ['verifyEmail', searchParams.get('token')],
    queryFn: () => verifyEmail({ token: searchParams.get('token')! }),
  });

  useEffect(() => {
    if (!isSuccess) return;

    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);

          return 0;
        }

        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [router, isSuccess]);
  useEffect(() => {
    if (countdown === 0) router.push('/login');
  }, [router, countdown]);

  return (
    <div className="bg-background flex min-h-dvh items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="border-border bg-card text-card-foreground space-y-6 rounded-xl border p-6 shadow-sm sm:p-8">
          {isLoading ? (
            <div className="space-y-4 text-center">
              <div className="flex justify-center">
                <Loader2 className="text-primary h-14 w-14 animate-spin" />
              </div>
              <h1 className="text-2xl font-semibold tracking-tight">{t.verifyEmail.loading}</h1>
              <p className="text-muted-foreground text-sm">{t.verifyEmail.verifying}</p>
            </div>
          ) : error ? (
            <div className="space-y-4 text-center">
              <div className="flex justify-center">
                <XCircle className="text-destructive h-14 w-14" />
              </div>
              <h1 className="text-destructive text-2xl font-semibold tracking-tight">
                {t.verifyEmail.error}
              </h1>
              <p className="text-muted-foreground text-sm">{error.message}</p>
              <div className="space-y-3 pt-4">
                <Button asChild className="w-full">
                  <Link href="/login">{t.verifyEmail.backToLogin}</Link>
                </Button>
              </div>
            </div>
          ) : isSuccess ? (
            <div className="space-y-4 text-center">
              <div className="flex justify-center">
                <CheckCircle2 className="h-14 w-14 text-emerald-500" />
              </div>
              <h1 className="text-2xl font-semibold tracking-tight text-emerald-600 dark:text-emerald-400">
                {t.verifyEmail.success}
              </h1>
              <p className="text-muted-foreground text-sm">{t.verifyEmail.successMessage}</p>
              <div className="bg-muted rounded-lg p-4">
                <p className="text-sm font-medium">
                  {t.verifyEmail.redirectingIn.replace('{countdown}', countdown.toString())}
                </p>
              </div>
              <div className="space-y-3 pt-4">
                <Button asChild className="w-full">
                  <Link href="/login">{t.verifyEmail.loginNow}</Link>
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-4 text-center">
              <div className="flex justify-center">
                <Mail className="text-primary h-14 w-14" />
              </div>
              <h1 className="text-2xl font-semibold tracking-tight">{t.verifyEmail.title}</h1>
              <p className="text-muted-foreground text-sm">{t.verifyEmail.checkEmailLink}</p>
              <div className="pt-2">
                <Button asChild variant="outline" className="w-full">
                  <Link href="/login">{t.verifyEmail.backToLogin}</Link>
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="bg-background flex min-h-dvh items-center justify-center p-4">
          <Loader2 className="text-muted-foreground h-10 w-10 animate-spin" />
        </div>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  );
}
