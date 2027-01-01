'use client';

import { useMemo, useEffect, useContext, useCallback, createContext } from 'react';

import vi from '../i18n/locales/vi.json';
import { I18nContextType } from '@/types/i18n';

const I18nContext = createContext<undefined | I18nContextType>(undefined);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = 'vi';
    }
  }, []);

  // Application is locked to Vietnamese per ERP requirement.
  const setLocale = useCallback(() => {
    // no-op
  }, []);
  const resetLocale = useCallback(() => {
    // no-op
  }, []);

  const locale = 'vi' as const;

  const contextValue = useMemo<I18nContextType>(
    () => ({ t: vi, locale, setLocale, resetLocale }),
    [locale, setLocale, resetLocale],
  );

  return <I18nContext.Provider value={contextValue}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const context = useContext(I18nContext);

  if (!context) {
    throw new Error('useI18n must be used within I18nProvider');
  }

  return context;
}
