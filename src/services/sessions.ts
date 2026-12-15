import {
  GetSessionsRequest,
  GetSessionsResponse,
  UpdateCurrentSessionLocationRequest,
  UpdateCurrentSessionLocationResponse,
} from '@/types';
import { apiClient } from '@/lib/api/api-client';
import { executeRequest } from '@/lib/api/error-handler';
import { revokeCurrentPushToken } from '@/lib/notifications/push-sync';

const getSessions = (params: GetSessionsRequest) =>
  executeRequest<GetSessionsResponse['data']>(() => apiClient.get('/users/sessions', { params }));

const logoutDevice = (sessionId: string) =>
  executeRequest<null>(() => apiClient.delete(`/users/sessions/${encodeURIComponent(sessionId)}`));

const logoutAllDevices = async () => {
  await revokeCurrentPushToken();
  return executeRequest<{ revokedCount: number }>(() => apiClient.delete('/users/sessions'));
};

const updateCurrentSessionLocation = (data: UpdateCurrentSessionLocationRequest) =>
  executeRequest<UpdateCurrentSessionLocationResponse['data']>(() =>
    apiClient.put('/users/sessions/current/location', data),
  );

export { getSessions, logoutDevice, logoutAllDevices, updateCurrentSessionLocation };
