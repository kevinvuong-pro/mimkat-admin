import { it, expect, describe } from 'vitest';
import { AxiosError, AxiosHeaders } from 'axios';

import { ApiError, executeRequest, handleApiError } from './error-handler';

function createAxiosError(status: number, data: unknown) {
  return new AxiosError('Request failed', 'ERR_BAD_REQUEST', undefined, undefined, {
    data,
    status,
    headers: {},
    statusText: 'Bad Request',
    config: { headers: new AxiosHeaders() },
  });
}

describe('handleApiError', () => {
  it('surfaces the first field validation message when backend returns Validation failed', () => {
    const err = createAxiosError(400, {
      success: false,
      statusCode: 400,
      path: '/users/me',
      error: 'Bad Request',
      message: 'Validation failed',
      timestamp: '2026-01-01T00:00:00.000Z',
      errors: [
        {
          field: 'username',
          constraint: 'matches',
          message: 'Username is reserved or invalid',
        },
      ],
    });

    const parsed = handleApiError(err);
    expect(parsed.message).toBe('Username is reserved or invalid');
    expect(parsed.errors).toHaveLength(1);
  });

  it('preserves direct backend error messages', () => {
    const err = createAxiosError(409, {
      success: false,
      statusCode: 409,
      error: 'Conflict',
      path: '/users/me',
      message: 'Username is already taken',
      timestamp: '2026-01-01T00:00:00.000Z',
    });

    expect(handleApiError(err).message).toBe('Username is already taken');
  });

  it('returns fallback ErrorResponse for unknown errors', () => {
    const parsed = handleApiError(new Error('Network down'));
    expect(parsed).toBeInstanceOf(Error);
    expect(parsed).toBeInstanceOf(ApiError);
    expect(parsed.statusCode).toBe(500);
    expect(parsed.success).toBe(false);
  });

  it('throws an ApiError instance from executeRequest on rejection', async () => {
    const err = createAxiosError(403, {
      success: false,
      statusCode: 403,
      error: 'Forbidden',
      path: '/admin/rbac/roles',
      message: 'Insufficient permissions',
      timestamp: '2026-01-01T00:00:00.000Z',
    });

    await expect(executeRequest(() => Promise.reject(err))).rejects.toThrow(ApiError);
    await expect(executeRequest(() => Promise.reject(err))).rejects.toThrow(
      'Insufficient permissions',
    );
  });
});
