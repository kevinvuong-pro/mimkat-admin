import type { Locale } from '@/types/i18n';

const localeMap: Record<Locale, string> = { en: 'en-US', vi: 'vi-VN' };

export function getIntlLocale(locale: Locale): string {
  return localeMap[locale] ?? 'en-US';
}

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

export function formatDate(value: Date | number | string, locale: Locale): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return getDateFormatter(locale).format(date);
}

export function formatNumber(value: number, locale: Locale): string {
  return getNumberFormatter(locale).format(value);
}

const vndFormatter = new Intl.NumberFormat('vi-VN', {
  currency: 'VND',
  style: 'currency',
  maximumFractionDigits: 0,
});

export function formatVnd(value: null | number | string | undefined): string {
  if (value === null || value === undefined || value === '') return '—';
  const num = Number(value);
  if (!Number.isFinite(num)) return '—';
  return vndFormatter.format(num);
}

const shortDateFormatter = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'short',
});

export function formatShortDate(value: Date | null | number | string | undefined): string {
  if (value === null || value === undefined) return '—';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return shortDateFormatter.format(date);
}
