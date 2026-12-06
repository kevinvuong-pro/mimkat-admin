import { createStore } from 'zustand/vanilla';

export type ConversationUnreadEntry = {
  unreadCount: number;
  conversationId: string;
};

export type ChatUnreadState = {
  notificationUnreadCount: number;
  unreadConversationCount: number;
  activeConversationId: string | null;
  conversationUnreadCounts: ConversationUnreadEntry[];
  incrementNotificationUnread: () => void;
  setNotificationUnreadCount: (count: number) => void;
  setActiveConversationId: (conversationId: string | null) => void;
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
    activeConversationId: init?.activeConversationId ?? null,
    conversationUnreadCounts: init?.conversationUnreadCounts ?? [],
    unreadConversationCount: init?.unreadConversationCount ?? 0,
    notificationUnreadCount: init?.notificationUnreadCount ?? 0,
    setActiveConversationId: (conversationId) => set({ activeConversationId: conversationId }),
    setUnreadSummary: (summary) =>
      set({
        conversationUnreadCounts: summary.conversationUnreadCounts,
        unreadConversationCount: summary.unreadConversationCount,
      }),
    setConversationUnread: (conversationId, unreadCount) =>
      set((state) => {
        const exists = state.conversationUnreadCounts.some(
          (c) => c.conversationId === conversationId,
        );
        const counts = exists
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
    incrementNotificationUnread: () =>
      set((state) => ({ notificationUnreadCount: state.notificationUnreadCount + 1 })),
    setNotificationUnreadCount: (count) => set({ notificationUnreadCount: count }),
  }));
