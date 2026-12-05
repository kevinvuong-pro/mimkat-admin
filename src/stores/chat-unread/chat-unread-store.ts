import { createStore } from 'zustand/vanilla';

export type ConversationUnreadEntry = {
  unreadCount: number;
  conversationId: string;
};

export type ChatUnreadState = {
  notificationUnreadCount: number;
  unreadConversationCount: number;
  conversationUnreadCounts: ConversationUnreadEntry[];
  setNotificationUnreadCount: (count: number) => void;
  setUnreadSummary: (summary: {
    unreadConversationCount: number;
    conversationUnreadCounts: ConversationUnreadEntry[];
  }) => void;
  markConversationRead: (conversationId: string) => void;
  incrementConversationUnread: (conversationId: string) => void;
  setConversationUnread: (conversationId: string, unreadCount: number) => void;
};

export const createChatUnreadStore = (init?: Partial<ChatUnreadState>) =>
  createStore<ChatUnreadState>()((set) => ({
    conversationUnreadCounts: init?.conversationUnreadCounts ?? [],
    unreadConversationCount: init?.unreadConversationCount ?? 0,
    notificationUnreadCount: init?.notificationUnreadCount ?? 0,
    setUnreadSummary: (summary) =>
      set({
        conversationUnreadCounts: summary.conversationUnreadCounts,
        unreadConversationCount: summary.unreadConversationCount,
      }),
    setConversationUnread: (conversationId, unreadCount) =>
      set((state) => {
        const counts = [...state.conversationUnreadCounts];
        const existing = counts.find((c) => c.conversationId === conversationId);
        if (existing) {
          existing.unreadCount = unreadCount;
        } else {
          counts.push({ conversationId, unreadCount });
        }
        return {
          conversationUnreadCounts: counts,
          unreadConversationCount: counts.filter((c) => c.unreadCount > 0).length,
        };
      }),
    markConversationRead: (conversationId) =>
      set((state) => {
        const counts = state.conversationUnreadCounts.map((c) =>
          c.conversationId === conversationId ? { ...c, unreadCount: 0 } : c,
        );
        return {
          conversationUnreadCounts: counts,
          unreadConversationCount: counts.filter((c) => c.unreadCount > 0).length,
        };
      }),
    incrementConversationUnread: (conversationId) =>
      set((state) => {
        const counts = state.conversationUnreadCounts.map((c) => {
          if (c.conversationId === conversationId) {
            return { ...c, unreadCount: c.unreadCount + 1 };
          }
          return c;
        });
        return {
          conversationUnreadCounts: counts,
          unreadConversationCount: counts.filter((c) => c.unreadCount > 0).length,
        };
      }),
    setNotificationUnreadCount: (count) => set({ notificationUnreadCount: count }),
  }));
