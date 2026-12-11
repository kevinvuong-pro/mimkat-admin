'use client';

import axios from 'axios';
import Image from 'next/image';
import { Loader2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { StoreApi, useStore } from 'zustand';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, useEffect, useContext, createContext } from 'react';

import { getMe } from '@/services/users';
import { CurrentUserState } from '@/types';
import { useI18n } from '@/providers/i18n-provider';
import { ErrorState } from '@/components/ui/state-display';
import { createCurrentUserStore } from './current-user-store';
import { clearTokens, getAccessToken } from '@/lib/auth/auth-token-storage';

const CurrentUserStoreContext = createContext<null | StoreApi<CurrentUserState>>(null);

const isAuthError = (error: unknown): boolean => {
  if (!error) return false;
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    return status === 401 || status === 403;
  }
  return false;
};

export const CurrentUserStoreProvider = ({ children }: { children: React.ReactNode }) => {
  const router = useRouter();

  const queryClient = useQueryClient();

  const { t } = useI18n();

  const [store] = useState(() => createCurrentUserStore({ currentUser: undefined }));

  const syncedUser = useStore(store, (state) => state.currentUser);

  const {
    error,
    refetch,
    isLoading,
    data: currentUser,
  } = useQuery({
    staleTime: 60_000,
    queryKey: ['getMe'],
    queryFn: getMe,
  });

  useEffect(() => {
    store.setState({ currentUser });
  }, [currentUser, store]);

  const shouldLogout =
    !isLoading && (!getAccessToken() || isAuthError(error) || (!error && !currentUser));

  useEffect(() => {
    if (shouldLogout) {
      clearTokens();
      queryClient.clear();
      router.replace('/login');
    }
  }, [shouldLogout, queryClient, router]);

  if (isLoading || shouldLogout) {
    return (
      <div className="bg-background flex min-h-dvh flex-col items-center justify-center gap-4 p-4">
        <div className="bg-primary/10 ring-primary/15 flex size-12 items-center justify-center rounded-xl ring-1">
          <Image
            width={28}
            height={28}
            alt="Mimkat"
            src="/images/logo.png"
            className="size-7 object-contain"
          />
        </div>
        <Loader2 className="text-muted-foreground size-5 animate-spin" />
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

  if (!currentUser || !syncedUser) return null;

  return (
    <CurrentUserStoreContext.Provider value={store}>{children}</CurrentUserStoreContext.Provider>
  );
};

export const useCurrentUserStore = <T,>(selector: (state: CurrentUserState) => T): T => {
  const store = useContext(CurrentUserStoreContext);

  if (!store) throw new Error('Missing CurrentUserStoreProvider');
  return useStore(store, selector);
};
