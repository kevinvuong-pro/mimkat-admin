'use client';

import { Command } from 'lucide-react';

import { useI18n } from '@/providers/i18n-provider';
import { RegisterForm } from '../_components/register-form';

export default function RegisterV1() {
  const { t } = useI18n();

  return (
    <div className="flex h-dvh">
      <div className="bg-background flex w-full items-center justify-center p-8 lg:w-2/3">
        <div className="w-full max-w-md space-y-10 py-24 lg:py-32">
          <div className="space-y-4 text-center">
            <div className="font-medium tracking-tight">{t.register.pageTitle}</div>
            <div className="text-muted-foreground mx-auto max-w-xl">
              {t.register.pageDescription}
            </div>
          </div>
          <div className="space-y-4">
            <RegisterForm />
          </div>
        </div>
      </div>

      <div className="bg-primary hidden lg:block lg:w-1/3">
        <div className="flex h-full flex-col items-center justify-center p-12 text-center">
          <div className="space-y-6">
            <Command className="text-primary-foreground mx-auto size-12" />
            <div className="space-y-2">
              <h1 className="text-primary-foreground text-5xl font-light">
                {t.register.heroTitle}
              </h1>
              <p className="text-primary-foreground/80 text-xl">{t.register.heroSubtitle}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
