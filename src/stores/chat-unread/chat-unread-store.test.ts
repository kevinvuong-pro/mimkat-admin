import { it, expect, describe } from 'vitest';

import { createChatUnreadStore } from './chat-unread-store';

describe('createChatUnreadStore', () => {
  it('tracks conversation unread counts and total unread conversations accurately', () => {
    const store = createChatUnreadStore();

    store.getState().setConversationUnread('conv-1', 3);
    store.getState().setConversationUnread('conv-2', 1);
    expect(store.getState().unreadConversationCount).toBe(2);

    store.getState().markConversationRead('conv-1');
    expect(store.getState().unreadConversationCount).toBe(1);
    expect(
      store.getState().conversationUnreadCounts.find((c) => c.conversationId === 'conv-1')
        ?.unreadCount,
    ).toBe(0);
  });

  it('tracks notification unread count increments and resets', () => {
    const store = createChatUnreadStore({ notificationUnreadCount: 2 });

    store.getState().incrementNotificationUnread();
    expect(store.getState().notificationUnreadCount).toBe(3);

    store.getState().setNotificationUnreadCount(0);
    expect(store.getState().notificationUnreadCount).toBe(0);
  });
});
