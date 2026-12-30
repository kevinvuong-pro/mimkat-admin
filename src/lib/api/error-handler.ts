import axios from 'axios';

import { ErrorResponse, ValidationError } from '@/types';

export const DEFAULT_API_ERROR_MESSAGE = 'An unexpected error occurred. Please try again later.';

export class ApiError extends Error implements ErrorResponse {
  path: string;
  error: string;
  timestamp: string;
  statusCode: number;
  errors?: ValidationError[];
  readonly hasExplicitMessage: boolean;
  readonly success = false as const;

  constructor(payload: ErrorResponse, hasExplicitMessage = true) {
    super(payload.message);
    this.name = 'ApiError';
    this.path = payload.path;
    this.error = payload.error;
    this.timestamp = payload.timestamp;
    this.statusCode = payload.statusCode;
    this.hasExplicitMessage = hasExplicitMessage;
    if (payload.errors) {
      this.errors = payload.errors;
    }
    Object.setPrototypeOf(this, ApiError.prototype);
  }
}

function buildApiErrorFromPayload(apiError: ErrorResponse): ApiError {
  const firstValidationMessage =
    apiError.message === 'Validation failed' &&
    Array.isArray(apiError.errors) &&
    typeof apiError.errors[0]?.message === 'string' &&
    apiError.errors[0].message.trim()
      ? apiError.errors[0].message
      : undefined;

  return new ApiError(
    firstValidationMessage ? { ...apiError, message: firstValidationMessage } : apiError,
    true,
  );
}

export const handleApiError = (error: unknown): ApiError => {
  if (error instanceof ApiError) {
    return error;
  }

  if (
    axios.isAxiosError(error) &&
    error.response?.data &&
    typeof error.response.data === 'object' &&
    'message' in error.response.data &&
    typeof (error.response.data as { message?: unknown }).message === 'string'
  ) {
    return buildApiErrorFromPayload(error.response.data as ErrorResponse);
  }

  return new ApiError(
    {
      success: false,
      error: 'Internal Server Error',
      message: DEFAULT_API_ERROR_MESSAGE,
      timestamp: new Date().toISOString(),
      statusCode: axios.isAxiosError(error) ? (error.response?.status ?? 500) : 500,
      path: axios.isAxiosError(error) ? error.config?.url || error.request?.path || '' : '',
    },
    false,
  );
};

export const executeRequest = async <T>(request: () => Promise<{ data: T }>): Promise<T> => {
  try {
    const response = await request();
    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
};

export const executeBlobRequest = async (request: () => Promise<Blob>): Promise<Blob> => {
  try {
    return await request();
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.data instanceof Blob) {
      const blob = error.response.data;
      if (!blob.type || blob.type.includes('json')) {
        try {
          const text = await blob.text();
          const parsed = JSON.parse(text) as Partial<ErrorResponse>;
          if (parsed && typeof parsed.message === 'string') {
            throw buildApiErrorFromPayload({
              success: false,
              errors: parsed.errors,
              message: parsed.message,
              error: parsed.error ?? 'Error',
              path: parsed.path ?? error.config?.url ?? '',
              timestamp: parsed.timestamp ?? new Date().toISOString(),
              statusCode: parsed.statusCode ?? error.response.status ?? 500,
            });
          }
        } catch (inner) {
          if (inner instanceof ApiError) throw inner;
        }
      }
    }
    throw handleApiError(error);
  }
};

export const getErrorMessage = (
  error: unknown,
  fallback = 'Something went wrong. Please try again.',
): string => {
  const apiError = handleApiError(error);
  if (apiError.hasExplicitMessage && apiError.message.trim()) {
    return apiError.message;
  }
  return fallback || apiError.message;
};
