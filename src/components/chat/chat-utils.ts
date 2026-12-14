import type { QueryClient } from '@tanstack/react-query';

import type { Locale } from '@/types/i18n';
import type { ChatUser, ChatMessage } from '@/types';
import { getIntlLocale } from '@/lib/formatting/formatters';
import { prependChatMessageToCache } from '@/lib/chat/chat-cache';

export const CHAT_PAGE_SIZE = 20;

export function displayUser(user: ChatUser, fallback?: string): string {
  return user.fullName || user.username || fallback || `User #${user.id.slice(0, 6)}`;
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
  locale: Locale,
  labels: { today: string; yesterday: string },
): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '—';
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfTarget = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const diffDays = Math.round((startOfToday - startOfTarget) / (24 * 60 * 60 * 1000));

  if (diffDays === 0) return labels.today;
  if (diffDays === 1) return labels.yesterday;
  return new Intl.DateTimeFormat(getIntlLocale(locale), { dateStyle: 'medium' }).format(date);
}

export function formatConversationTime(isoDate: string, locale: Locale): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  const intlLocale = getIntlLocale(locale);
  const now = new Date();
  const isSameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  if (isSameDay) {
    return date.toLocaleTimeString(intlLocale, { hour: '2-digit', minute: '2-digit' });
  }
  return new Intl.DateTimeFormat(intlLocale, { day: 'numeric', month: 'short' }).format(date);
}
