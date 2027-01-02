import { apiClient } from '@/lib/api/api-client';
import { executeRequest } from '@/lib/api/error-handler';
import type { HealthResponse } from '@/types/api/health';

export const checkHealth = () => executeRequest<HealthResponse>(() => apiClient.get('/health'));
