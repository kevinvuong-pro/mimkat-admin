'use client';

import Link from 'next/link';
import { Suspense } from 'react';

import { useI18n } from '@/providers/i18n-provider';
import { AuthShell } from '../_components/auth-shell';
import { LoginForm } from '../_components/login-form';
import { GoogleButton } from '../_components/social-auth/google-button';

export default function LoginPage() {
  const { t } = useI18n();

  return (
    <AuthShell
      variant="split"
      title={t.login.pageTitle}
      heroTitle={t.login.heroTitle}
      heroSubtitle={t.login.heroSubtitle}
      description={t.login.pageDescription}
    >
      <div className="space-y-4">
        <Suspense fallback={<div className="bg-muted h-[200px] animate-pulse rounded-md" />}>
          <LoginForm />
        </Suspense>
        <div className="relative py-1">
          <div className="absolute inset-0 flex items-center">
            <span className="border-border w-full border-t" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-background text-muted-foreground px-2">
              {t.home.orContinueWith}
            </span>
          </div>
        </div>
        <GoogleButton variant="outline" className="w-full" />
        <p className="text-muted-foreground border-border border-t pt-4 text-center text-sm">
          {t.login.noAccount}{' '}
          <Link
            href="/register"
            prefetch={false}
            className="text-primary font-medium hover:underline"
          >
            {t.login.register}
          </Link>
        </p>
      </div>
    </AuthShell>
  );
}
