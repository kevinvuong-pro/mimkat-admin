import type { Locale } from '@/types/i18n';

const localeMap: Record<Locale, string> = { en: 'en-US', vi: 'vi-VN' };

const dateFormatters: Partial<Record<Locale, Intl.DateTimeFormat>> = {};
const numberFormatters: Partial<Record<Locale, Intl.NumberFormat>> = {};

function getDateFormatter(locale: Locale): Intl.DateTimeFormat {
  let formatter = dateFormatters[locale];
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(localeMap[locale], {
      timeStyle: 'short',
      dateStyle: 'medium',
    });
    dateFormatters[locale] = formatter;
  }
  return formatter;
}

function getNumberFormatter(locale: Locale): Intl.NumberFormat {
  let formatter = numberFormatters[locale];
  if (!formatter) {
    formatter = new Intl.NumberFormat(localeMap[locale]);
    numberFormatters[locale] = formatter;
  }
  return formatter;
}

export function formatDate(value: string | number | Date, locale: Locale): string {
  return getDateFormatter(locale).format(new Date(value));
}

export function formatNumber(value: number, locale: Locale): string {
  return getNumberFormatter(locale).format(value);
}
