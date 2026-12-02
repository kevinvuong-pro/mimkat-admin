import {
  GetSessionsRequest,
  GetSessionsResponse,
  UpdateCurrentSessionLocationRequest,
  UpdateCurrentSessionLocationResponse,
} from '@/types';
import { apiClient } from '@/lib/api/api-client';
import { handleApiError } from '@/lib/api/error-handler';

const getSessions = async (params: GetSessionsRequest) => {
  try {
    const endpoint = '/users/sessions';

    const response: GetSessionsResponse = await apiClient.get(endpoint, { params });

    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
};

const updateCurrentSessionLocation = async (data: UpdateCurrentSessionLocationRequest) => {
  try {
    const endpoint = '/users/sessions/current/location';

    const response: UpdateCurrentSessionLocationResponse = await apiClient.put(endpoint, data);

    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
};

export { getSessions, updateCurrentSessionLocation };
