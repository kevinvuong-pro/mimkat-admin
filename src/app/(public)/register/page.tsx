'use client';

import { useI18n } from '@/providers/i18n-provider';
import { AuthShell } from '../_components/auth-shell';
import { RegisterForm } from '../_components/register-form';

export default function RegisterPage() {
  const { t } = useI18n();

  return (
    <AuthShell
      variant="split"
      title={t.register.pageTitle}
      heroTitle={t.register.heroTitle}
      heroSubtitle={t.register.heroSubtitle}
      description={t.register.pageDescription}
    >
      <div className="space-y-4">
        <RegisterForm />
      </div>
    </AuthShell>
  );
}
