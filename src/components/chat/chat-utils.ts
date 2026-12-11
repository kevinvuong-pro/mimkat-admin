import type { QueryClient } from '@tanstack/react-query';

import type { ChatUser, ChatMessage } from '@/types';
import { prependChatMessageToCache } from '@/lib/chat/chat-cache';

export const CHAT_PAGE_SIZE = 20;

export function displayUser(user: ChatUser): string {
  return user.fullName || user.username || user.id;
}

export function addMessageToCache(
  queryClient: QueryClient,
  conversationId: string,
  message: ChatMessage,
): boolean {
  if (!queryClient.getQueryData(['chat', 'messages', conversationId])) return false;
  prependChatMessageToCache(queryClient, conversationId, message);
  return true;
}

export function formatMessageDateLabel(
  isoDate: string,
  locale: string,
  labels: { today: string; yesterday: string },
): string {
  const date = new Date(isoDate);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfTarget = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const diffDays = Math.round((startOfToday - startOfTarget) / (24 * 60 * 60 * 1000));

  if (diffDays === 0) return labels.today;
  if (diffDays === 1) return labels.yesterday;
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(date);
}

export function formatConversationTime(isoDate: string, locale: string): string {
  const date = new Date(isoDate);
  const now = new Date();
  const isSameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  if (isSameDay) {
    return date.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
  }
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }).format(date);
}
