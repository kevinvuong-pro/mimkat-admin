import {
  GetSessionsRequest,
  GetSessionsResponse,
  UpdateCurrentSessionLocationRequest,
  UpdateCurrentSessionLocationResponse,
} from '@/types';
import { apiClient } from '@/lib/api/api-client';
import { executeRequest } from '@/lib/api/error-handler';

const getSessions = (params: GetSessionsRequest) =>
  executeRequest<GetSessionsResponse['data']>(() => apiClient.get('/users/sessions', { params }));

const logoutDevice = (sessionId: string) =>
  executeRequest<null>(() => apiClient.delete(`/users/sessions/${encodeURIComponent(sessionId)}`));

const logoutAllDevices = () =>
  executeRequest<{ revokedCount: number }>(() => apiClient.delete('/users/sessions'));

const updateCurrentSessionLocation = (data: UpdateCurrentSessionLocationRequest) =>
  executeRequest<UpdateCurrentSessionLocationResponse['data']>(() =>
    apiClient.put('/users/sessions/current/location', data),
  );

export { getSessions, logoutDevice, logoutAllDevices, updateCurrentSessionLocation };
