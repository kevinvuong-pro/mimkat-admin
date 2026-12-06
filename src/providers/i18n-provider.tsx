'use client';

import { Locale, Messages, I18nContextType } from '@/types/i18n';
import { useMemo, useState, useEffect, useContext, useCallback, createContext } from 'react';

import en from '../i18n/locales/en.json';
import vi from '../i18n/locales/vi.json';

const I18nContext = createContext<I18nContextType | undefined>(undefined);

const messages: Record<Locale, Messages> = { en, vi };

const isValidLocale = (value: string | null): value is Locale =>
  value !== null && Object.prototype.hasOwnProperty.call(messages, value);

export const getInitialLocale = (): Locale => {
  if (typeof window === 'undefined') return 'en';

  try {
    const savedLocale = localStorage.getItem('locale');
    if (isValidLocale(savedLocale)) return savedLocale;
  } catch {
    // Ignore storage access errors in privacy-restricted browsers
  }

  const browserLang = navigator.language.toLowerCase();
  if (browserLang.startsWith('vi')) return 'vi';
  if (browserLang.startsWith('en')) return 'en';

  return 'en';
};

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [isReady, setIsReady] = useState(false);
  const [locale, setLocaleState] = useState<Locale>('en');

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLocaleState(getInitialLocale()); // Locale is initialized from browser storage after hydration to avoid server/client mismatches.
    setIsReady(true);
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = locale;
    }
  }, [locale]);

  const setLocale = useCallback((newLocale: Locale) => {
    if (!isValidLocale(newLocale)) return;
    setLocaleState(newLocale);
    try {
      localStorage.setItem('locale', newLocale);
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const contextValue = useMemo<I18nContextType>(
    () => ({ locale, setLocale, t: messages[locale] ?? messages.en }),
    [locale, setLocale],
  );

  if (!isReady) return null;

  return <I18nContext.Provider value={contextValue}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const context = useContext(I18nContext);

  if (!context) {
    throw new Error('useI18n must be used within I18nProvider');
  }

  return context;
}
