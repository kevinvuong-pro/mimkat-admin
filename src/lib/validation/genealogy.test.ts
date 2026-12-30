import { it, expect, describe } from 'vitest';

import {
  parseStrictOptionalInt,
  validateOptionalHttpsUrl,
  validatePartialDateFields,
  validateChronologicalDates,
} from './genealogy';

describe('genealogy form validation helpers', () => {
  it('rejects non-numeric strings instead of silently returning null', () => {
    expect(parseStrictOptionalInt('', 'Năm sinh', 1, 9999)).toEqual({ value: null });
    expect(parseStrictOptionalInt('1990', 'Năm sinh', 1, 9999)).toEqual({ value: 1990 });
    expect(parseStrictOptionalInt('1990?', 'Năm sinh', 1, 9999).error).toBeDefined();
    expect(parseStrictOptionalInt('1995.5', 'Năm sinh', 1, 9999).error).toBeDefined();
  });

  it('validates Gregorian partial dates including leap years and discontiguous day-without-month', () => {
    expect(
      validatePartialDateFields({ day: '15', month: '', year: '1990' }, 'Ngày sinh').error,
    ).toBeDefined();

    expect(
      validatePartialDateFields({ day: '29', month: '2', year: '2023' }, 'Ngày sinh').error,
    ).toBeDefined();

    expect(
      validatePartialDateFields({ day: '29', month: '2', year: '2024' }, 'Ngày sinh').date,
    ).toEqual({ day: 29, month: 2, year: 2024 });
  });

  it('enforces chronological order and safe HTTPS media URLs', () => {
    expect(
      validateChronologicalDates(
        { day: null, year: 2005, month: null },
        { day: null, year: 1990, month: null },
        'Ngày sinh',
        'Ngày mất',
      ),
    ).toBeTruthy();

    expect(validateOptionalHttpsUrl('javascript:alert(1)').error).toBeDefined();
    expect(validateOptionalHttpsUrl('https://cdn.example.com/a.webp')).toEqual({
      url: 'https://cdn.example.com/a.webp',
    });
  });
});
