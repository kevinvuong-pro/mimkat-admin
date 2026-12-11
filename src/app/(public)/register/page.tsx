'use client';

import Image from 'next/image';

import { useI18n } from '@/providers/i18n-provider';
import { RegisterForm } from '../_components/register-form';

export default function RegisterV1() {
  const { t } = useI18n();

  return (
    <div className="flex min-h-dvh">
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
            <h1 className="text-2xl font-semibold tracking-tight">{t.register.pageTitle}</h1>
            <p className="text-muted-foreground mx-auto max-w-xl text-sm">
              {t.register.pageDescription}
            </p>
          </div>
          <div className="space-y-4">
            <RegisterForm />
          </div>
        </div>
      </div>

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
                {t.register.heroTitle}
              </h2>
              <p className="text-primary-foreground/80 text-base xl:text-xl">
                {t.register.heroSubtitle}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
