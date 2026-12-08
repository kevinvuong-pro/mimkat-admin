'use client';

import { StoreApi, useStore } from 'zustand';
import { useState, useContext, createContext, type ReactNode } from 'react';

import { type ChatUnreadState, createChatUnreadStore } from './chat-unread-store';

const ChatUnreadStoreContext = createContext<null | StoreApi<ChatUnreadState>>(null);

export function ChatUnreadStoreProvider({ children }: { children: ReactNode }) {
  const [store] = useState<StoreApi<ChatUnreadState>>(() => createChatUnreadStore());

  return (
    <ChatUnreadStoreContext.Provider value={store}>{children}</ChatUnreadStoreContext.Provider>
  );
}

export const useChatUnreadStore = <T,>(selector: (state: ChatUnreadState) => T): T => {
  const store = useContext(ChatUnreadStoreContext);

  if (!store) throw new Error('useChatUnreadStore must be used within ChatUnreadStoreProvider');
  return useStore(store, selector);
};
