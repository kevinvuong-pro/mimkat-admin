import { it, expect, describe } from 'vitest';
import { AxiosError, AxiosHeaders } from 'axios';

import {
  ApiError,
  executeRequest,
  handleApiError,
  getErrorMessage,
  executeBlobRequest,
} from './error-handler';

function createAxiosError(status: number, data: unknown) {
  return new AxiosError('Request failed', 'ERR_BAD_REQUEST', undefined, undefined, {
    data,
    status,
    headers: {},
    statusText: 'Bad Request',
    config: { headers: new AxiosHeaders() },
  });
}

describe('handleApiError & getErrorMessage', () => {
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
    expect(getErrorMessage(err, 'Fallback')).toBe('Username is reserved or invalid');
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

  it('uses caller-provided Vietnamese fallback when error has no explicit API message', () => {
    const networkErr = new Error('Network down');
    const parsed = handleApiError(networkErr);
    expect(parsed).toBeInstanceOf(ApiError);
    expect(parsed.statusCode).toBe(500);
    expect(parsed.hasExplicitMessage).toBe(false);
    expect(getErrorMessage(networkErr, 'Không thể tải cây gia phả')).toBe(
      'Không thể tải cây gia phả',
    );
  });

  it('decodes JSON ErrorResponse payloads wrapped inside Blob error responses', async () => {
    const jsonBlob = new Blob(
      [
        JSON.stringify({
          success: false,
          statusCode: 403,
          error: 'Forbidden',
          path: '/documents/1/download',
          timestamp: '2026-01-01T00:00:00.000Z',
          message: 'Only genealogy admins can access this document',
        }),
      ],
      { type: 'application/json' },
    );
    const err = createAxiosError(403, jsonBlob);

    await expect(executeBlobRequest(() => Promise.reject(err))).rejects.toThrow(
      'Only genealogy admins can access this document',
    );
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
