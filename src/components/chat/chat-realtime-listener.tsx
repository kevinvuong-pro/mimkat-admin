'use client';

import { useChatRealtime } from '@/hooks/use-chat-realtime';

export function ChatRealtimeListener() {
  useChatRealtime();

  return null;
}
