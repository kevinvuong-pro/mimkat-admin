import { it, expect, describe } from 'vitest';

import { isAuthError } from './current-user-provider';

describe('isAuthError', () => {
  it('detects normalized ErrorResponse 401 and 403 errors', () => {
    expect(isAuthError({ statusCode: 401, message: 'Unauthorized' })).toBe(true);
    expect(isAuthError({ statusCode: 403, message: 'Forbidden' })).toBe(true);
  });

  it('ignores non-auth status codes and unknown errors', () => {
    expect(isAuthError({ statusCode: 500, message: 'Server error' })).toBe(false);
    expect(isAuthError({ statusCode: 404, message: 'Not found' })).toBe(false);
    expect(isAuthError(new Error('Network error'))).toBe(false);
    expect(isAuthError(null)).toBe(false);
  });
});
