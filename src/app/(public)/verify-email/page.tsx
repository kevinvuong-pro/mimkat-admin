'use client';

import Link from 'next/link';
import { useMutation } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import { useRef, Suspense, useState, useEffect } from 'react';
import { Mail, Loader2, XCircle, CheckCircle2 } from 'lucide-react';

import { verifyEmail } from '@/services/auth';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/providers/i18n-provider';
import { AuthShell } from '../_components/auth-shell';

function VerifyEmailContent() {
  const { t } = useI18n();

  const router = useRouter();

  const searchParams = useSearchParams();

  const [countdown, setCountdown] = useState(10);

  const attemptedTokenRef = useRef<null | string>(null);

  const { error, isIdle, mutate, isPending, isSuccess } = useMutation({
    mutationFn: verifyEmail,
  });

  const token = searchParams.get('token')?.trim() || '';

  useEffect(() => {
    if (!token || attemptedTokenRef.current === token) return;
    attemptedTokenRef.current = token;
    mutate({ token });
  }, [mutate, token]);

  const isLoading = Boolean(token) && (isIdle || isPending);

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
    <AuthShell>
      {isLoading ? (
        <div className="space-y-4 text-center">
          <div className="bg-primary/10 mx-auto flex size-14 items-center justify-center rounded-full">
            <Loader2 className="text-primary size-7 animate-spin" />
          </div>
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
            {t.verifyEmail.loading}
          </h1>
          <p className="text-muted-foreground text-sm">{t.verifyEmail.verifying}</p>
        </div>
      ) : error ? (
        <div className="space-y-4 text-center">
          <div className="bg-destructive/10 mx-auto flex size-14 items-center justify-center rounded-full">
            <XCircle className="text-destructive size-7" />
          </div>
          <h1 className="text-destructive text-xl font-semibold tracking-tight sm:text-2xl">
            {t.verifyEmail.error}
          </h1>
          <p className="text-muted-foreground text-sm">{error.message}</p>
          <div className="pt-2">
            <Button asChild className="w-full">
              <Link href="/login">{t.verifyEmail.backToLogin}</Link>
            </Button>
          </div>
        </div>
      ) : isSuccess ? (
        <div className="space-y-4 text-center">
          <div className="bg-success/12 mx-auto flex size-14 items-center justify-center rounded-full">
            <CheckCircle2 className="text-success size-7" />
          </div>
          <h1 className="text-success text-xl font-semibold tracking-tight sm:text-2xl">
            {t.verifyEmail.success}
          </h1>
          <p className="text-muted-foreground text-sm">{t.verifyEmail.successMessage}</p>
          <div className="bg-muted rounded-lg p-3.5">
            <p className="text-sm font-medium tabular-nums">
              {t.verifyEmail.redirectingIn.replace('{countdown}', countdown.toString())}
            </p>
          </div>
          <div className="pt-2">
            <Button asChild className="w-full">
              <Link href="/login">{t.verifyEmail.loginNow}</Link>
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4 text-center">
          <div className="bg-primary/10 mx-auto flex size-14 items-center justify-center rounded-full">
            <Mail className="text-primary size-7" />
          </div>
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
            {t.verifyEmail.title}
          </h1>
          <p className="text-muted-foreground text-sm">{t.verifyEmail.checkEmailLink}</p>
          <div className="pt-2">
            <Button asChild variant="outline" className="w-full">
              <Link href="/login">{t.verifyEmail.backToLogin}</Link>
            </Button>
          </div>
        </div>
      )}
    </AuthShell>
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
