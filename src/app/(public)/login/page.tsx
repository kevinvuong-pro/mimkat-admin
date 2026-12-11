'use client';

import Link from 'next/link';
import Image from 'next/image';
import { Suspense } from 'react';

import { useI18n } from '@/providers/i18n-provider';
import { LoginForm } from '../_components/login-form';
import { GoogleButton } from '../_components/social-auth/google-button';

export default function LoginV1() {
  const { t } = useI18n();

  return (
    <div className="flex min-h-dvh">
      <div className="bg-primary hidden lg:block lg:w-1/3">
        <div className="flex h-full flex-col items-center justify-center p-12 text-center">
          <div className="space-y-6">
            <Image
              width={56}
              height={56}
              alt="Mimkat"
              src="/images/logo.png"
              className="mx-auto size-14 rounded-xl bg-white/95 p-2 shadow-sm"
            />
            <div className="space-y-2">
              <h2 className="text-primary-foreground text-3xl font-light xl:text-5xl">
                {t.login.heroTitle}
              </h2>
              <p className="text-primary-foreground/80 text-base xl:text-xl">
                {t.login.heroSubtitle}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-background flex w-full items-center justify-center p-4 sm:p-8 lg:w-2/3">
        <div className="w-full max-w-md space-y-6 py-6 sm:space-y-8 sm:py-12 lg:py-16">
          <div className="space-y-2 text-center">
            <Image
              width={44}
              height={44}
              alt="Mimkat"
              src="/images/logo.png"
              className="mx-auto mb-3 size-11 rounded-lg object-contain lg:hidden"
            />
            <h1 className="text-2xl font-semibold tracking-tight">{t.login.pageTitle}</h1>
            <p className="text-muted-foreground mx-auto max-w-xl text-sm">
              {t.login.pageDescription}
            </p>
          </div>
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
        </div>
      </div>
    </div>
  );
}
