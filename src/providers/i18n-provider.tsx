'use client';

import { useMemo, useState, useEffect, useContext, useCallback, createContext } from 'react';

import en from '../i18n/locales/en.json';
import vi from '../i18n/locales/vi.json';
import { Locale, Messages, I18nContextType } from '@/types/i18n';

const I18nContext = createContext<undefined | I18nContextType>(undefined);

const messages: Record<Locale, Messages> = { en, vi };

const isValidLocale = (value: null | string): value is Locale =>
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
  const [locale, setLocaleState] = useState<Locale>('en');

  useEffect(() => {
    const detected = getInitialLocale();
    if (detected !== 'en') {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLocaleState(detected);
    }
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

  const resetLocale = useCallback(() => {
    try {
      localStorage.removeItem('locale');
    } catch {
      // Ignore storage access errors
    }
    setLocaleState(getInitialLocale());
  }, []);

  const contextValue = useMemo<I18nContextType>(
    () => ({ locale, setLocale, resetLocale, t: messages[locale] ?? messages.en }),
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
