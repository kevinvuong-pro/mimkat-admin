'use client';

import { toast } from 'sonner';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { useRef, useEffect, useCallback } from 'react';

import type { ChatMessage } from '@/types';
import { getUnreadSummary } from '@/services/chat';
import { hasPermission } from '@/lib/auth/permissions';
import { prependChatMessageToCache } from '@/lib/chat/chat-cache';
import { getUnreadNotificationCount } from '@/services/notifications';
import { useChatSocket } from '@/components/chat/chat-socket-provider';
import { useChatUnreadStore } from '@/stores/chat-unread/chat-unread-provider';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';

export interface ChatRealtimeOptions {
  onMessage?: (payload: {
    unreadCount: number;
    conversationId: string;
    message: { id: string; content: string; senderId: string; createdAt: string };
  }) => void;
}

export function useChatRealtime(options: ChatRealtimeOptions = {}) {
  const router = useRouter();

  const queryClient = useQueryClient();

  const { socket } = useChatSocket();

  const setNotificationUnreadCount = useChatUnreadStore(
    (state) => state.setNotificationUnreadCount,
  );
  const incrementNotificationUnread = useChatUnreadStore(
    (state) => state.incrementNotificationUnread,
  );
  const setUnreadSummary = useChatUnreadStore((state) => state.setUnreadSummary);
  const activeConversationId = useChatUnreadStore((state) => state.activeConversationId);
  const setConversationUnread = useChatUnreadStore((state) => state.setConversationUnread);
  const markConversationReadStore = useChatUnreadStore((state) => state.markConversationRead);

  const currentUser = useCurrentUserStore((state) => state.currentUser);

  const optionsRef = useRef(options);
  const lastUnreadSyncAtRef = useRef(0);
  const activeConversationIdRef = useRef(activeConversationId);

  useEffect(() => {
    optionsRef.current = options;
  }, [options]);
  useEffect(() => {
    activeConversationIdRef.current = activeConversationId;
  }, [activeConversationId]);

  const refreshChatUnreadSummary = useCallback(() => {
    void getUnreadSummary()
      .then((summary: any) => {
        const data = summary.data ?? summary;
        setUnreadSummary({
          unreadConversationCount: data.unreadConversationCount ?? 0,
          conversationUnreadCounts: data.conversationUnreadCounts ?? [],
        });
      })
      .catch(() => {});
  }, [setUnreadSummary]);

  // Thông báo mới (sidebar badge + làm mới danh sách inbox nếu đang mở)
  const handleNotificationNew = useCallback(() => {
    incrementNotificationUnread();
    void queryClient.invalidateQueries({ queryKey: ['notifications'] });
  }, [incrementNotificationUnread, queryClient]);

  // Cập nhật thông tin cuộc hội thoại (đổi tên nhóm, thêm/xoá thành viên)
  const handleConversationUpdated = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] });
  }, [queryClient]);

  // Xóa / rời khỏi cuộc hội thoại
  const handleConversationChange = useCallback(
    (payload: { conversationId: string }) => {
      markConversationReadStore(payload.conversationId);
      void queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] });
    },
    [markConversationReadStore, queryClient],
  );

  const permissions = currentUser?.permissions ?? [];
  const canReadChat = hasPermission(permissions, 'chat', 'read');
  const canReadNotifications = hasPermission(permissions, 'notifications', 'read');

  const currentUserId = currentUser?.id;

  // Khi nhận tin nhắn mới (dù có chọn cuộc hội thoại hay không)
  const handleMessageNew = useCallback(
    (payload: {
      unreadCount: number;
      conversationId: string;
      message: {
        id: string;
        content: string;
        senderId: string;
        createdAt: string;
        sender?: { fullName?: null | string; username?: null | string };
      };
    }) => {
      const { message, unreadCount, conversationId } = payload;

      // Cập nhật badge unread chính xác trên từng item hội thoại (số đã tính từ server)
      setConversationUnread(conversationId, unreadCount);

      // Cập nhật cache tin nhắn nếu đang mở hội thoại đó
      prependChatMessageToCache(queryClient, conversationId, message as ChatMessage);

      // Invalidate danh sách hội thoại để cập nhật lần cuối / unread realtime
      void queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] });

      // Hiển thị toast trên mọi màn hình (trừ tin nhắn của chính bản thân gửi hoặc đang xem đúng cuộc hội thoại đó)
      const isHidden = document.visibilityState !== 'visible';
      const senderName = message.sender?.fullName || message.sender?.username || 'Người dùng';
      const isCurrentTabFocused = document.hasFocus();
      const isOwnMessage = message.senderId === (currentUserId ?? '');
      const isViewingConversation = activeConversationIdRef.current === conversationId;

      if (!isOwnMessage && !isViewingConversation) {
        toast(`${senderName}: ${message.content}`, {
          className: 'chat-realtime-toast',
          id: `chat-message-${message.id}`,
          action: {
            label: 'Xem',
            onClick: () => {
              toast.dismiss(`chat-message-${message.id}`);
              if (typeof window !== 'undefined') {
                router.push(`/messages?conversation=${conversationId}`);
              }
            },
          },
          ...(isHidden || !isCurrentTabFocused ? { requireInteraction: true } : {}),
          ...(isHidden ? { icon: '💬' } : {}),
        });
      }

      optionsRef.current.onMessage?.({ message, unreadCount, conversationId });
    },
    [router, setConversationUnread, queryClient, currentUserId],
  );

  // Khi tạo cuộc hội thoại mới (bên phía người được thêm / người nhận)
  const handleConversationNew = useCallback(
    (conversation: {
      id: string;
      type: string;
      title: null | string;
      updatedAt: Date | string;
      createdById?: null | string;
    }) => {
      void queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] });
      refreshChatUnreadSummary();
      if (conversation.type === 'DIRECT') return;
      if (conversation.createdById && conversation.createdById === currentUserId) return;
      toast('Cuộc hội thoại mới', {
        className: 'chat-realtime-toast',
        id: `chat-conversation-${conversation.id}`,
        action: {
          label: 'Xem',
          onClick: () => {
            toast.dismiss(`chat-conversation-${conversation.id}`);
            if (typeof window !== 'undefined') {
              router.push(`/messages?conversation=${conversation.id}`);
            }
          },
        },
      });
    },
    [router, queryClient, refreshChatUnreadSummary, currentUserId],
  );

  const syncUnreadCounts = useCallback(
    (force = false) => {
      if (!currentUserId) return;
      const now = Date.now();
      if (!force && now - lastUnreadSyncAtRef.current < 2000) return;
      lastUnreadSyncAtRef.current = now;

      if (canReadChat) {
        refreshChatUnreadSummary();
      } else {
        setUnreadSummary({ unreadConversationCount: 0, conversationUnreadCounts: [] });
      }
      if (canReadNotifications) {
        // Khởi tạo badge thông báo chưa đọc từ server
        void getUnreadNotificationCount()
          .then((result: any) => {
            setNotificationUnreadCount(result?.unreadCount ?? 0);
          })
          .catch(() => {});
      } else {
        setNotificationUnreadCount(0);
      }
    },
    [
      currentUserId,
      canReadChat,
      canReadNotifications,
      refreshChatUnreadSummary,
      setUnreadSummary,
      setNotificationUnreadCount,
    ],
  );

  useEffect(() => {
    if (!socket) return;
    const handleConnect = () => syncUnreadCounts(false);
    socket.on('connect', handleConnect);
    if (canReadChat) {
      socket.on('message:new', handleMessageNew);
      socket.on('conversation:new', handleConversationNew);
      socket.on('conversation:updated', handleConversationUpdated);
      socket.on('conversation:removed', handleConversationChange);
      socket.on('conversation:deleted', handleConversationChange);
    }
    if (canReadNotifications) {
      socket.on('notification:new', handleNotificationNew);
    }
    return () => {
      socket.off('connect', handleConnect);
      if (canReadChat) {
        socket.off('message:new', handleMessageNew);
        socket.off('conversation:new', handleConversationNew);
        socket.off('conversation:updated', handleConversationUpdated);
        socket.off('conversation:removed', handleConversationChange);
        socket.off('conversation:deleted', handleConversationChange);
      }
      if (canReadNotifications) {
        socket.off('notification:new', handleNotificationNew);
      }
    };
  }, [
    socket,
    canReadChat,
    canReadNotifications,
    syncUnreadCounts,
    handleMessageNew,
    handleConversationNew,
    handleConversationUpdated,
    handleNotificationNew,
    handleConversationChange,
  ]);

  // Khởi tạo unread summary khi mount
  useEffect(() => {
    syncUnreadCounts(true);
  }, [syncUnreadCounts]);

  // Làm mới badge thông báo chưa đọc (gọi sau khi đọc thông báo ở NotificationCenter)
  const refreshNotificationUnreadCount = useCallback(async () => {
    if (!canReadNotifications) {
      setNotificationUnreadCount(0);
      return;
    }
    try {
      const result = await getUnreadNotificationCount();
      setNotificationUnreadCount(result?.unreadCount ?? 0);
    } catch {
      // swallow lỗi réseau, badge sẽ được khôi phục sau lần kết nối lại
    }
  }, [canReadNotifications, setNotificationUnreadCount]);

  return {
    setConversationUnread,
    markConversationReadStore,
    setNotificationUnreadCount,
    refreshNotificationUnreadCount,
  };
}
