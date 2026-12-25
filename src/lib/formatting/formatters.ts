const VI_INTL_LOCALE = 'vi-VN';

export function getIntlLocale(): string {
  return VI_INTL_LOCALE;
}

const viDateFormatter = new Intl.DateTimeFormat(VI_INTL_LOCALE, {
  timeStyle: 'short',
  dateStyle: 'medium',
});

const viNumberFormatter = new Intl.NumberFormat(VI_INTL_LOCALE);

export function formatDate(value: Date | number | string): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return viDateFormatter.format(date);
}

export function formatNumber(value: number): string {
  return viNumberFormatter.format(value);
}
