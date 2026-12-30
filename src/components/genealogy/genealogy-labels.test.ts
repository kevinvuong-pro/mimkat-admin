import { it, expect, describe } from 'vitest';

import { formatLifeYears } from './genealogy-labels';

describe('formatLifeYears', () => {
  it('formats solar years for living and deceased persons', () => {
    expect(formatLifeYears({ birthYear: 1990, isDeceased: false })).toBe('1990 – nay');
    expect(formatLifeYears({ birthYear: 1920, deathYear: 1995, isDeceased: true })).toBe(
      '1920 – 1995',
    );
  });

  it('falls back to lunar years with (ÂL) suffix when solar years are missing', () => {
    expect(formatLifeYears({ birthYear: null, isDeceased: false, birthLunarYear: 1955 })).toBe(
      '1955 (ÂL) – nay',
    );
    expect(
      formatLifeYears({
        birthYear: null,
        deathYear: null,
        isDeceased: true,
        birthLunarYear: 1900,
        deathLunarYear: 1975,
      }),
    ).toBe('1900 (ÂL) – 1975 (ÂL)');
  });

  it('shows ? when neither solar nor lunar years are known', () => {
    expect(formatLifeYears({ isDeceased: true })).toBe('? – ?');
  });
});
