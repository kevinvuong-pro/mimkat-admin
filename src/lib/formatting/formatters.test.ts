import { it, expect, describe } from 'vitest';

import { formatDate, formatNumber, getIntlLocale } from './formatters';

describe('formatters', () => {
  it('formats numbers using the selected locale', () => {
    expect(formatNumber(1234567, 'vi')).toBe('1.234.567');
    expect(formatNumber(1234567, 'en')).toBe('1,234,567');
  });

  it('maps locales and safely formats valid and invalid dates', () => {
    expect(getIntlLocale('en')).toBe('en-US');
    expect(getIntlLocale('vi')).toBe('vi-VN');
    expect(formatDate('invalid-date-string', 'en')).toBe('—');
    expect(formatDate('2026-06-15T12:00:00.000Z', 'en')).toContain('2026');
  });
});
