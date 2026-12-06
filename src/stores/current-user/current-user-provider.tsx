'use client';

import axios from 'axios';
import { useRouter } from 'next/navigation';
import { StoreApi, useStore } from 'zustand';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, useContext, useEffect, createContext } from 'react';

import { getMe } from '@/services/users';
import { CurrentUserState } from '@/types';
import { Button } from '@/components/ui/button';
import { clearTokens, getAccessToken } from '@/lib/auth/auth-token-storage';
import { createCurrentUserStore } from './current-user-store';

const CurrentUserStoreContext = createContext<StoreApi<CurrentUserState> | null>(null);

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
  const [store] = useState(() => createCurrentUserStore({ currentUser: undefined }));
  const syncedUser = useStore(store, (state) => state.currentUser);

  const {
    error,
    refetch,
    isLoading,
    data: currentUser,
  } = useQuery({
    queryFn: getMe,
    staleTime: 60_000,
    queryKey: ['getMe'],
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

  if (isLoading || shouldLogout) return null;

  if (error && !currentUser) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 p-4 text-center">
        <p className="text-muted-foreground text-sm">
          Unable to load your account right now. Please try again.
        </p>
        <Button type="button" variant="outline" onClick={() => void refetch()}>
          Retry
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
