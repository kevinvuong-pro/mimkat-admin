import axios from 'axios';

import { ErrorResponse } from '@/types';

export const handleApiError = (error: unknown): ErrorResponse => {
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

    return firstValidationMessage ? { ...apiError, message: firstValidationMessage } : apiError;
  }

  return {
    success: false,
    error: 'Internal Server Error',
    timestamp: new Date().toISOString(),
    message: 'An unexpected error occurred. Please try again later.',
    statusCode: axios.isAxiosError(error) ? (error.response?.status ?? 500) : 500,
    path: axios.isAxiosError(error) ? error.config?.url || error.request?.path || '' : '',
  };
};

export const executeRequest = async <T>(request: () => Promise<{ data: T }>): Promise<T> => {
  try {
    const response = await request();
    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
};
