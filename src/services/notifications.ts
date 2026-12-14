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
import { executeRequest } from '@/lib/api/error-handler';

const revokeFcmToken = (data: RevokeFcmTokenRequest) =>
  executeRequest<RevokeFcmTokenResponse['data']>(() =>
    apiClient.delete('/notifications/devices', { data }),
  );

const registerFcmToken = (data: RegisterFcmTokenRequest) =>
  executeRequest<RegisterFcmTokenResponse['data']>(() =>
    apiClient.post('/notifications/devices', data),
  );

const listNotifications = (data: ListNotificationsRequest) =>
  executeRequest<ListNotificationsResponse['data']>(() =>
    apiClient.get('/notifications', { params: data }),
  );

const createNotification = (data: CreateNotificationRequest) =>
  executeRequest<CreateNotificationResponse['data']>(() =>
    apiClient.post('/admin/notifications', data),
  );

const markNotificationRead = (data: MarkNotificationReadRequest) =>
  executeRequest<MarkNotificationReadResponse['data']>(() =>
    apiClient.patch(`/notifications/${encodeURIComponent(data.notificationId)}/read`),
  );

const getUnreadNotificationCount = () =>
  executeRequest<UnreadNotificationCountResponse['data']>(() =>
    apiClient.get('/notifications/unread-count'),
  );

export {
  revokeFcmToken,
  registerFcmToken,
  listNotifications,
  createNotification,
  markNotificationRead,
  getUnreadNotificationCount,
};
