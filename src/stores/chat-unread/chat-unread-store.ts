import { createStore } from 'zustand/vanilla';

export type ConversationUnreadEntry = {
  unreadCount: number;
  conversationId: string;
};

export type ChatUnreadState = {
  notificationUnreadCount: number;
  unreadConversationCount: number;
  activeConversationId: string | null;
  incrementNotificationUnread: () => void;
  conversationUnreadCounts: ConversationUnreadEntry[];
  setNotificationUnreadCount: (count: number) => void;
  setUnreadSummary: (summary: {
    unreadConversationCount: number;
    conversationUnreadCounts: ConversationUnreadEntry[];
  }) => void;
  markConversationRead: (conversationId: string) => void;
  setActiveConversationId: (conversationId: string | null) => void;
  setConversationUnread: (conversationId: string, unreadCount: number) => void;
};

export const createChatUnreadStore = (init?: Partial<ChatUnreadState>) =>
  createStore<ChatUnreadState>()((set) => ({
    activeConversationId: init?.activeConversationId ?? null,
    unreadConversationCount: init?.unreadConversationCount ?? 0,
    notificationUnreadCount: init?.notificationUnreadCount ?? 0,
    conversationUnreadCounts: init?.conversationUnreadCounts ?? [],
    setUnreadSummary: (summary) =>
      set({
        conversationUnreadCounts: summary.conversationUnreadCounts,
        unreadConversationCount: summary.unreadConversationCount,
      }),
    setConversationUnread: (conversationId, unreadCount) =>
      set((state) => {
        const existing = state.conversationUnreadCounts.find(
          (c) => c.conversationId === conversationId,
        );
        if (existing && existing.unreadCount === unreadCount) return state;
        if (!existing && unreadCount === 0) return state;

        const counts = existing
          ? state.conversationUnreadCounts.map((c) =>
              c.conversationId === conversationId ? { ...c, unreadCount } : c,
            )
          : [...state.conversationUnreadCounts, { conversationId, unreadCount }];
        return {
          conversationUnreadCounts: counts,
          unreadConversationCount: counts.filter((c) => c.unreadCount > 0).length,
        };
      }),
    markConversationRead: (conversationId) =>
      set((state) => {
        const existing = state.conversationUnreadCounts.find(
          (c) => c.conversationId === conversationId,
        );
        if (!existing || existing.unreadCount === 0) return state;

        const counts = state.conversationUnreadCounts.map((c) =>
          c.conversationId === conversationId ? { ...c, unreadCount: 0 } : c,
        );
        return {
          conversationUnreadCounts: counts,
          unreadConversationCount: counts.filter((c) => c.unreadCount > 0).length,
        };
      }),
    setNotificationUnreadCount: (count) => set({ notificationUnreadCount: count }),
    incrementNotificationUnread: () =>
      set((state) => ({ notificationUnreadCount: state.notificationUnreadCount + 1 })),
    setActiveConversationId: (conversationId) => set({ activeConversationId: conversationId }),
  }));
