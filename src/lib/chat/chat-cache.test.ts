import { it, expect, describe } from 'vitest';
import { QueryClient } from '@tanstack/react-query';

import type { ChatMessage } from '@/types';
import { prependChatMessageToCache } from './chat-cache';

const makeMessage = (id: string, content: string): ChatMessage => ({
  id,
  content,
  senderId: 'user-1',
  conversationId: 'conv-1',
  createdAt: '2026-01-01T00:00:00.000Z',
  sender: { avatar: null, id: 'user-1', fullName: 'Alice', username: 'alice' },
});

describe('prependChatMessageToCache', () => {
  it('prepends a new message and deduplicates by id', () => {
    const queryClient = new QueryClient();
    const initial = makeMessage('msg-1', 'Hello');
    const next = makeMessage('msg-2', 'World');

    queryClient.setQueryData(['chat', 'messages', 'conv-1'], {
      pageParams: [1],
      pages: [
        {
          items: [initial],
          meta: {
            page: 1,
            total: 1,
            perPage: 20,
            totalPages: 1,
            hasNextPage: false,
            hasPreviousPage: false,
          },
        },
      ],
    });

    prependChatMessageToCache(queryClient, 'conv-1', next);
    prependChatMessageToCache(queryClient, 'conv-1', next);

    const cached = queryClient.getQueryData<{ pages: { items: ChatMessage[] }[] }>([
      'chat',
      'messages',
      'conv-1',
    ]);
    expect(cached?.pages[0].items.map((item) => item.id)).toEqual(['msg-2', 'msg-1']);
  });
});
