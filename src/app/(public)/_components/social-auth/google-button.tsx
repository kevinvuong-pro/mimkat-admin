'use client';

import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { useI18n } from '@/providers/i18n-provider';
import { cn, resolveSameOriginPath } from '@/lib/utils';
import { getNormalizedApiUrl } from '@/lib/api/api-client';

export const OAUTH_REDIRECT_STORAGE_KEY = 'gia-pha-oauth-redirect';

export function GoogleButton({ className, ...props }: React.ComponentProps<typeof Button>) {
  const { t } = useI18n();

  const handleGoogleLogin = () => {
    const apiUrl = getNormalizedApiUrl();
    if (!apiUrl) {
      toast.error(t.accessControl.somethingWentWrong);
      return;
    }

    try {
      const searchParams = new URLSearchParams(window.location.search);
      const safeRedirect = resolveSameOriginPath(searchParams.get('redirect'));
      if (safeRedirect) {
        window.sessionStorage.setItem(OAUTH_REDIRECT_STORAGE_KEY, safeRedirect);
      } else {
        window.sessionStorage.removeItem(OAUTH_REDIRECT_STORAGE_KEY);
      }
    } catch {
      // Ignore sessionStorage restrictions in private browsing
    }

    const currentOrigin = window.location.origin;
    const callbackUrl = `${currentOrigin}/auth/callback`;
    const href = `${apiUrl}/auth/google?redirect_url=${encodeURIComponent(callbackUrl)}`;

    window.location.href = href;
  };

  return (
    <Button
      type="button"
      variant="secondary"
      className={cn(className)}
      onClick={handleGoogleLogin}
      {...props}
    >
      <svg aria-hidden="true" className="size-4" viewBox="0 0 24 24">
        <path
          fill="#4285F4"
          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
        />
        <path
          fill="#34A853"
          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        />
        <path
          fill="#FBBC05"
          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
        />
        <path
          fill="#EA4335"
          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
        />
      </svg>
      {t.login.googleLogin}
    </Button>
  );
}
