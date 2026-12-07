'use client';

import Image from 'next/image';

import { useI18n } from '@/providers/i18n-provider';
import { RegisterForm } from '../_components/register-form';

export default function RegisterV1() {
  const { t } = useI18n();

  return (
    <div className="flex min-h-dvh">
      <div className="bg-background flex w-full items-center justify-center p-6 sm:p-8 lg:w-2/3">
        <div className="w-full max-w-md space-y-8 py-12 lg:py-20">
          <div className="space-y-2 text-center">
            <Image
              src="/images/logo.png"
              alt="Mimkat"
              width={44}
              height={44}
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
              src="/images/logo.png"
              alt="Mimkat"
              width={56}
              height={56}
              className="mx-auto size-14 rounded-xl bg-white/95 p-2 shadow-sm"
            />
            <div className="space-y-2">
              <h2 className="text-primary-foreground text-5xl font-light">
                {t.register.heroTitle}
              </h2>
              <p className="text-primary-foreground/80 text-xl">{t.register.heroSubtitle}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
