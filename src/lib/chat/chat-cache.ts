import type { InfiniteData, QueryClient } from '@tanstack/react-query';

import type { ChatMessage } from '@/types';

type ChatMessagesPage = {
  meta: unknown;
  items: ChatMessage[];
};

export function prependChatMessageToCache(
  queryClient: QueryClient,
  conversationId: string,
  message: ChatMessage,
) {
  queryClient.setQueryData<InfiniteData<ChatMessagesPage>>(
    ['chat', 'messages', conversationId],
    (old) => {
      if (!old?.pages?.length) return old;
      if (old.pages.some((page) => page.items.some((item) => item.id === message.id))) {
        return old;
      }
      const [first, ...rest] = old.pages;
      return {
        ...old,
        pages: [{ ...first, items: [message, ...first.items] }, ...rest],
      };
    },
  );
}
