import { createStore } from 'zustand/vanilla';

import type { UnreadSummaryEntry } from '@/types';

export type ConversationUnreadEntry = UnreadSummaryEntry;

export type ChatUnreadState = {
  notificationUnreadCount: number;
  unreadConversationCount: number;
  activeConversationId: null | string;
  incrementNotificationUnread: () => void;
  conversationUnreadCounts: ConversationUnreadEntry[];
  setNotificationUnreadCount: (count: number) => void;
  markConversationRead: (conversationId: string) => void;
  setActiveConversationId: (conversationId: null | string) => void;
  setConversationUnread: (conversationId: string, unreadCount: number) => void;
  setUnreadSummary: (summary: {
    unreadConversationCount: number;
    conversationUnreadCounts: ConversationUnreadEntry[];
  }) => void;
};

function updateConversationUnread(
  state: ChatUnreadState,
  conversationId: string,
  unreadCount: number,
  createIfMissing: boolean,
): ChatUnreadState | Partial<ChatUnreadState> {
  const existing = state.conversationUnreadCounts.find((c) => c.conversationId === conversationId);
  if (existing && existing.unreadCount === unreadCount) return state;
  if (!existing && (!createIfMissing || unreadCount === 0)) return state;

  const counts = existing
    ? state.conversationUnreadCounts.map((c) =>
        c.conversationId === conversationId ? { ...c, unreadCount } : c,
      )
    : [...state.conversationUnreadCounts, { unreadCount, conversationId }];
  return {
    conversationUnreadCounts: counts,
    unreadConversationCount: counts.filter((c) => c.unreadCount > 0).length,
  };
}

export const createChatUnreadStore = (init?: Partial<ChatUnreadState>) =>
  createStore<ChatUnreadState>()((set) => ({
    activeConversationId: init?.activeConversationId ?? null,
    notificationUnreadCount: init?.notificationUnreadCount ?? 0,
    unreadConversationCount: init?.unreadConversationCount ?? 0,
    conversationUnreadCounts: init?.conversationUnreadCounts ?? [],
    setNotificationUnreadCount: (count) => set({ notificationUnreadCount: count }),
    setActiveConversationId: (conversationId) => set({ activeConversationId: conversationId }),
    incrementNotificationUnread: () =>
      set((state) => ({ notificationUnreadCount: state.notificationUnreadCount + 1 })),
    markConversationRead: (conversationId) =>
      set((state) => updateConversationUnread(state, conversationId, 0, false)),
    setConversationUnread: (conversationId, unreadCount) =>
      set((state) => updateConversationUnread(state, conversationId, unreadCount, true)),
    setUnreadSummary: (summary) =>
      set({
        unreadConversationCount: summary.unreadConversationCount,
        conversationUnreadCounts: summary.conversationUnreadCounts,
      }),
  }));
