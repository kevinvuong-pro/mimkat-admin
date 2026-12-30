import { it, expect, describe } from 'vitest';

import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  USERNAME_VALIDATION_REGEX,
  getPasswordRequirementChecks,
} from './password';

describe('password & username validation', () => {
  const labels = {
    lower: 'lower',
    upper: 'upper',
    length: 'length',
    number: 'number',
  };

  it('enforces min 8 and max 72 character password bounds', () => {
    const valid = getPasswordRequirementChecks('ValidPass1', labels);
    expect(valid.every((item) => item.met)).toBe(true);

    const tooLong = getPasswordRequirementChecks(`Aa1${'x'.repeat(PASSWORD_MAX_LENGTH)}`, labels);
    expect(tooLong.find((item) => item.label === 'length')?.met).toBe(false);
    expect(PASSWORD_MIN_LENGTH).toBe(8);
    expect(PASSWORD_MAX_LENGTH).toBe(72);
  });

  it('rejects reserved route usernames case-insensitively while accepting valid handles', () => {
    for (const reserved of [
      'me',
      'API',
      'Admin',
      'login',
      'sessions',
      'messages',
      'genealogies',
      'system-audit',
      'discover',
      'access-control',
      'notifications',
    ]) {
      expect(USERNAME_VALIDATION_REGEX.test(reserved)).toBe(false);
    }

    expect(USERNAME_VALIDATION_REGEX.test('cuong.vuong_01')).toBe(true);
    expect(USERNAME_VALIDATION_REGEX.test('bad..dots')).toBe(false);
  });
});
