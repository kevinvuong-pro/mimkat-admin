import { it, expect, describe } from 'vitest';

import vi from './locales/vi.json';

function collectStrings(obj: Record<string, unknown>, prefix = ''): Array<[string, string]> {
  const result: Array<[string, string]> = [];
  for (const [key, val] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      result.push(...collectStrings(val as Record<string, unknown>, path));
    } else {
      result.push([path, String(val)]);
    }
  }
  return result;
}

describe('Vietnamese UI dictionary (vi.json)', () => {
  it('contains non-empty Vietnamese strings and no multi-language switcher keys', () => {
    const entries = collectStrings(vi);
    expect(entries.length).toBeGreaterThan(50);

    for (const [key, text] of entries) {
      expect(text.trim().length, `Chuỗi tiếng Việt trống tại khóa ${key}`).toBeGreaterThan(0);
      expect(key).not.toBe('home.language');
      expect(key).not.toBe('home.english');
    }
  });
});
