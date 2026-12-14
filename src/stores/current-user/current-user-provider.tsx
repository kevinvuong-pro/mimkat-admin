'use client';

import { Loader2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useEffect, useContext, createContext } from 'react';

import { getMe } from '@/services/users';
import { CurrentUserState } from '@/types';
import { useI18n } from '@/providers/i18n-provider';
import { ErrorState } from '@/components/ui/state-display';
import { getCurrentPath, buildLoginRedirectPath } from '@/lib/api/api-client-helpers';
import { clearTokens, getAccessToken, getRefreshToken } from '@/lib/auth/auth-token-storage';

const CurrentUserStoreContext = createContext<null | CurrentUserState>(null);

export const isAuthError = (error: unknown): boolean => {
  if (!error || typeof error !== 'object') return false;
  if ('statusCode' in error && typeof error.statusCode === 'number') {
    return error.statusCode === 401 || error.statusCode === 403;
  }
  if (
    'response' in error &&
    error.response &&
    typeof error.response === 'object' &&
    'status' in error.response &&
    typeof error.response.status === 'number'
  ) {
    return error.response.status === 401 || error.response.status === 403;
  }
  return false;
};

export const CurrentUserStoreProvider = ({ children }: { children: React.ReactNode }) => {
  const router = useRouter();

  const queryClient = useQueryClient();

  const { t } = useI18n();

  const hasStoredCredentials =
    typeof window === 'undefined' ? true : Boolean(getAccessToken() || getRefreshToken());

  const {
    error,
    refetch,
    isLoading,
    data: currentUser,
  } = useQuery({
    staleTime: 60_000,
    queryKey: ['getMe'],
    enabled: hasStoredCredentials,
    queryFn: getMe,
  });

  const storeValue = useMemo(() => ({ currentUser }), [currentUser]);

  const shouldLogout =
    !hasStoredCredentials ||
    (!isLoading && (!getAccessToken() || isAuthError(error) || (!error && !currentUser)));

  useEffect(() => {
    if (shouldLogout) {
      clearTokens();
      queryClient.clear();
      router.replace(buildLoginRedirectPath(getCurrentPath()));
    }
  }, [shouldLogout, queryClient, router]);

  if (isLoading || shouldLogout) {
    return (
      <div className="bg-background flex min-h-dvh items-center justify-center p-4">
        <Loader2 className="text-muted-foreground size-6 animate-spin" />
      </div>
    );
  }

  if (error && !currentUser) {
    return (
      <div className="bg-background flex min-h-dvh items-center justify-center p-4">
        <ErrorState
          retryLabel={t.home.retry}
          className="w-full max-w-md"
          onRetry={() => void refetch()}
          title={t.home.accountLoadError}
        />
      </div>
    );
  }

  if (!currentUser) return null;

  return (
    <CurrentUserStoreContext.Provider value={storeValue}>
      {children}
    </CurrentUserStoreContext.Provider>
  );
};

export const useCurrentUserStore = <T,>(selector: (state: CurrentUserState) => T): T => {
  const value = useContext(CurrentUserStoreContext);

  if (!value) throw new Error('Missing CurrentUserStoreProvider');
  return selector(value);
};
