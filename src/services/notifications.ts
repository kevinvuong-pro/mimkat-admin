import type {
  RevokeFcmTokenRequest,
  RevokeFcmTokenResponse,
  RegisterFcmTokenRequest,
  ListNotificationsRequest,
  RegisterFcmTokenResponse,
  CreateNotificationRequest,
  ListNotificationsResponse,
  CreateNotificationResponse,
  MarkNotificationReadRequest,
  MarkNotificationReadResponse,
  UnreadNotificationCountResponse,
} from '@/types';
import { apiClient } from '@/lib/api/api-client';
import { handleApiError } from '@/lib/api/error-handler';

const revokeFcmToken = async (data: RevokeFcmTokenRequest) => {
  try {
    const enpoint = '/notifications/devices';

    const response: RevokeFcmTokenResponse = await apiClient.delete(enpoint, { data });

    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
};

const registerFcmToken = async (data: RegisterFcmTokenRequest) => {
  try {
    const enpoint = '/notifications/devices';

    const response: RegisterFcmTokenResponse = await apiClient.post(enpoint, data);

    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
};

const listNotifications = async (data: ListNotificationsRequest) => {
  try {
    const enpoint = '/notifications';

    const response: ListNotificationsResponse = await apiClient.get(enpoint, { params: data });

    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
};

const createNotification = async (data: CreateNotificationRequest) => {
  try {
    const enpoint = '/admin/notifications';

    const response: CreateNotificationResponse = await apiClient.post(enpoint, data);

    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
};

const markNotificationRead = async (data: MarkNotificationReadRequest) => {
  try {
    const enpoint = `/notifications/${data.notificationId}/read`;

    const response: MarkNotificationReadResponse = await apiClient.patch(enpoint);

    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
};

const getUnreadNotificationCount = async () => {
  try {
    const endpoint = '/notifications/unread-count';

    const response: UnreadNotificationCountResponse = await apiClient.get(endpoint);

    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
};

export {
  revokeFcmToken,
  registerFcmToken,
  listNotifications,
  createNotification,
  markNotificationRead,
  getUnreadNotificationCount,
};
