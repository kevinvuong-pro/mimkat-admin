'use client';

import { cn } from '@/lib/utils';
import { useI18n } from '@/context/i18n';
import { Button } from '@/components/ui/button';

export function GoogleButton({ className, ...props }: React.ComponentProps<typeof Button>) {
  const { t } = useI18n();

  const handleGoogleLogin = () => {
    const currentOrigin = window.location.origin;
    const apiUrl = process.env.NEXT_PUBLIC_API_URL;
    const callbackUrl = `${currentOrigin}/auth/callback`;
    const href = `${apiUrl}/auth/google?redirect_url=${encodeURIComponent(callbackUrl)}`;

    window.location.href = href;
  };

  return (
    <Button variant="secondary" className={cn(className)} onClick={handleGoogleLogin} {...props}>
      {t.login.googleLogin}
    </Button>
  );
}
