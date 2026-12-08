'use client';

import axios from 'axios';
import { Loader2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { StoreApi, useStore } from 'zustand';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, useEffect, useContext, createContext } from 'react';

import { getMe } from '@/services/users';
import { CurrentUserState } from '@/types';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/providers/i18n-provider';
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
      <div className="bg-background flex min-h-screen items-center justify-center">
        <Loader2 className="text-muted-foreground size-6 animate-spin" />
      </div>
    );
  }

  if (error && !currentUser) {
    return (
      <div className="bg-background flex min-h-screen flex-col items-center justify-center gap-3 p-4 text-center">
        <p className="text-muted-foreground text-sm">{t.home.accountLoadError}</p>
        <Button type="button" variant="outline" onClick={() => void refetch()}>
          {t.home.retry}
        </Button>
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
