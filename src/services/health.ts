import { apiClient } from '@/lib/api/api-client';
import { executeRequest } from '@/lib/api/error-handler';

interface HealthResponseData {
  status: 'ok';
  dependencies: {
    redis: boolean;
    storage: boolean;
    database: boolean;
  };
}

const getHealth = () => executeRequest<HealthResponseData>(() => apiClient.get('/health'));

export { getHealth };
export type { HealthResponseData };
