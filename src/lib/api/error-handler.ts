import axios from 'axios';

import { ErrorResponse, ValidationError } from '@/types';

export class ApiError extends Error implements ErrorResponse {
  path: string;
  error: string;
  timestamp: string;
  statusCode: number;
  errors?: ValidationError[];
  readonly success = false as const;

  constructor(payload: ErrorResponse) {
    super(payload.message);
    this.name = 'ApiError';
    this.path = payload.path;
    this.error = payload.error;
    this.timestamp = payload.timestamp;
    this.statusCode = payload.statusCode;
    if (payload.errors) {
      this.errors = payload.errors;
    }
    Object.setPrototypeOf(this, ApiError.prototype);
  }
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
    const apiError = error.response.data as ErrorResponse;
    const firstValidationMessage =
      apiError.message === 'Validation failed' &&
      Array.isArray(apiError.errors) &&
      typeof apiError.errors[0]?.message === 'string' &&
      apiError.errors[0].message.trim()
        ? apiError.errors[0].message
        : undefined;

    return new ApiError(
      firstValidationMessage ? { ...apiError, message: firstValidationMessage } : apiError,
    );
  }

  return new ApiError({
    success: false,
    error: 'Internal Server Error',
    timestamp: new Date().toISOString(),
    message: 'Đã xảy ra lỗi kết nối hoặc hệ thống. Vui lòng thử lại sau.',
    statusCode: axios.isAxiosError(error) ? (error.response?.status ?? 500) : 500,
    path: axios.isAxiosError(error) ? error.config?.url || error.request?.path || '' : '',
  });
};

export const executeRequest = async <T>(request: () => Promise<{ data: T }>): Promise<T> => {
  try {
    const response = await request();
    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
};
