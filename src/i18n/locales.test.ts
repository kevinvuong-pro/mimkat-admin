import { it, expect, describe } from 'vitest';

import en from './locales/en.json';
import vi from './locales/vi.json';

function flattenMessages(obj: Record<string, unknown>, prefix = ''): Map<string, string> {
  const entries = new Map<string, string>();
  for (const [key, value] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      for (const [childKey, childVal] of flattenMessages(
        value as Record<string, unknown>,
        fullKey,
      )) {
        entries.set(childKey, childVal);
      }
    } else {
      entries.set(fullKey, String(value));
    }
  }
  return entries;
}

function extractPlaceholders(template: string): string[] {
  return Array.from(template.matchAll(/\{([a-zA-Z0-9_]+)\}/g), (match) => match[1]).sort();
}

describe('i18n locale parity (en vs vi)', () => {
  it('maintains 100% key and placeholder parity between en.json and vi.json', () => {
    const enMap = flattenMessages(en);
    const viMap = flattenMessages(vi);

    expect([...viMap.keys()].sort()).toEqual([...enMap.keys()].sort());

    for (const [key, enText] of enMap.entries()) {
      const viText = viMap.get(key) ?? '';
      expect(viText.trim().length, `Empty Vietnamese translation for ${key}`).toBeGreaterThan(0);
      expect(extractPlaceholders(viText), `Mismatched placeholders for ${key}`).toEqual(
        extractPlaceholders(enText),
      );
    }
  });
});
