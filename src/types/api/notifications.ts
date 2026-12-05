import type { PaginatedData, SuccessResponse } from './api-response';

type PushPlatform = 'WEB' | 'IOS' | 'ANDROID';

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  createdAt: string;
  url: string | null;
  body: string | null;
  readAt: string | null;
  metadata: Record<string, unknown> | null;
}

// Requests
interface RevokeFcmTokenRequest {
  token: string;
}

interface RegisterFcmTokenRequest {
  token: string;
  userAgent?: string;
  deviceName?: string;
  deviceType?: string;
  platform: PushPlatform;
}

interface ListNotificationsRequest {
  page: number;
  limit: number;
}

interface CreateNotificationRequest {
  body: string;
  type: string;
  url?: string;
  title: string;
  userIds: string[];
  metadata?: Record<string, unknown>;
}

interface MarkNotificationReadRequest {
  notificationId: string;
}

// Responses
type RevokeFcmTokenResponse = SuccessResponse<{ revoked: boolean }>;
type RegisterFcmTokenResponse = SuccessResponse<{
  id: string;
  createdAt: string;
  platform: PushPlatform;
}>;
type ListNotificationsResponse = SuccessResponse<PaginatedData<NotificationItem>>;
type CreateNotificationResponse = SuccessResponse<{ created: number }>;
type MarkNotificationReadResponse = SuccessResponse<{ id: string; read: boolean }>;
type UnreadNotificationCountResponse = SuccessResponse<{ unreadCount: number }>;

export type {
  PushPlatform,
  NotificationItem,

  // Requests
  RevokeFcmTokenRequest,
  RegisterFcmTokenRequest,
  ListNotificationsRequest,
  CreateNotificationRequest,
  MarkNotificationReadRequest,

  // Responses
  RevokeFcmTokenResponse,
  RegisterFcmTokenResponse,
  ListNotificationsResponse,
  CreateNotificationResponse,
  MarkNotificationReadResponse,
  UnreadNotificationCountResponse,
};
