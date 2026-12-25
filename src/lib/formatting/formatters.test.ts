import { it, expect, describe } from 'vitest';

import { formatDate, formatNumber, getIntlLocale } from './formatters';

describe('formatters (vi-VN)', () => {
  it('formats numbers using Vietnamese thousand separators', () => {
    expect(formatNumber(1234567)).toBe('1.234.567');
  });

  it('uses vi-VN locale and safely formats valid and invalid dates', () => {
    expect(getIntlLocale()).toBe('vi-VN');
    expect(formatDate('invalid-date-string')).toBe('—');
    expect(formatDate('2026-06-15T12:00:00.000Z')).toContain('2026');
  });
});
