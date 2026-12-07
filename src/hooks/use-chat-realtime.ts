'use client';

import { toast } from 'sonner';
import { useRouter } from 'next/navigation';
import { useRef, useEffect, useCallback } from 'react';

import { getUnreadSummary } from '@/services/chat';
import { hasPermission } from '@/lib/auth/permissions';
import { useQueryClient } from '@tanstack/react-query';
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
  const { socket } = useChatSocket();
  const queryClient = useQueryClient();
  const currentUser = useCurrentUserStore((state) => state.currentUser);

  const currentUserId = currentUser?.id;

  const setNotificationUnreadCount = useChatUnreadStore(
    (state) => state.setNotificationUnreadCount,
  );
  const incrementNotificationUnread = useChatUnreadStore(
    (state) => state.incrementNotificationUnread,
  );
  const setUnreadSummary = useChatUnreadStore((state) => state.setUnreadSummary);
  const setConversationUnread = useChatUnreadStore((state) => state.setConversationUnread);
  const markConversationReadStore = useChatUnreadStore((state) => state.markConversationRead);
  const activeConversationId = useChatUnreadStore((state) => state.activeConversationId);

  const optionsRef = useRef(options);
  const activeConversationIdRef = useRef(activeConversationId);
  const lastUnreadSyncAtRef = useRef(0);
  const permissions = currentUser?.permissions ?? [];
  const canReadChat = hasPermission(permissions, 'chat', 'read');
  const canReadNotifications = hasPermission(permissions, 'notifications', 'read');

  useEffect(() => {
    optionsRef.current = options;
  }, [options]);

  useEffect(() => {
    activeConversationIdRef.current = activeConversationId;
  }, [activeConversationId]);

  // Khi nhận tin nhắn mới (dù có chọn cuộc hội thoại hay không)
  const handleMessageNew = useCallback(
    (payload: {
      conversationId: string;
      message: {
        id: string;
        content: string;
        senderId: string;
        createdAt: string;
        sender?: { fullName?: string | null; username?: string | null };
      };
      unreadCount: number;
    }) => {
      const { conversationId, message, unreadCount } = payload;

      // Cập nhật badge unread chính xác trên từng item hội thoại (số đã tính từ server)
      setConversationUnread(conversationId, unreadCount);

      // Cập nhật cache tin nhắn nếu đang mở hội thoại đó
      const messageQueryKey = ['chat', 'messages', conversationId];
      if (queryClient.getQueryData(messageQueryKey)) {
        queryClient.setQueryData(
          messageQueryKey,
          (
            current: { pages: { items: any[]; meta: unknown }[]; pageParams: number[] } | undefined,
          ) => {
            if (!current || current.pages.length === 0) return current;
            if (current.pages.some((page) => page.items.some((item) => item.id === message.id))) {
              return current;
            }
            const [first, ...rest] = current.pages;
            return {
              ...current,
              pages: [{ ...first, items: [message, ...first.items] }, ...rest],
            };
          },
        );
      }

      // Invalidate danh sách hội thoại để cập nhật lần cuối / unread realtime
      void queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] });

      // Hiển thị toast trên mọi màn hình (trừ tin nhắn của chính bản thân gửi hoặc đang xem đúng cuộc hội thoại đó)
      const isHidden = document.visibilityState !== 'visible';
      const senderName = message.sender?.fullName || message.sender?.username || 'Người dùng';
      const isCurrentTabFocused = document.hasFocus();
      const isOwnMessage = message.senderId === (currentUserId ?? '');
      const isViewingConversation =
        !isHidden && isCurrentTabFocused && activeConversationIdRef.current === conversationId;

      if (!isOwnMessage && !isViewingConversation) {
        toast(`${senderName}: ${message.content}`, {
          id: `chat-message-${message.id}`,
          className: 'chat-realtime-toast',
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

      optionsRef.current.onMessage?.({ conversationId, message, unreadCount });
    },
    [router, setConversationUnread, queryClient, currentUserId],
  );

  // Khi tạo cuộc hội thoại mới (bên phía người được thêm / người nhận)
  const handleConversationNew = useCallback(
    (conversation: {
      id: string;
      title: string | null;
      type: string;
      createdById?: string | null;
      updatedAt: string | Date;
    }) => {
      void queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] });
      void getUnreadSummary()
        .then((summary: any) => {
          const data = summary.data ?? summary;
          setUnreadSummary({
            conversationUnreadCounts: data.conversationUnreadCounts ?? [],
            unreadConversationCount: data.unreadConversationCount ?? 0,
          });
        })
        .catch(() => {});
      if (conversation.type === 'DIRECT') return;
      if (conversation.createdById && conversation.createdById === currentUserId) return;
      toast('Cuộc hội thoại mới', {
        id: `chat-conversation-${conversation.id}`,
        className: 'chat-realtime-toast',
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
    [router, queryClient, setUnreadSummary, currentUserId],
  );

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

  const syncUnreadCounts = useCallback(
    (force = false) => {
      if (!currentUserId) return;
      const now = Date.now();
      if (!force && now - lastUnreadSyncAtRef.current < 2000) return;
      lastUnreadSyncAtRef.current = now;

      if (canReadChat) {
        void getUnreadSummary()
          .then((summary: any) => {
            const data = summary.data ?? summary;
            setUnreadSummary({
              conversationUnreadCounts: data.conversationUnreadCounts ?? [],
              unreadConversationCount: data.unreadConversationCount ?? 0,
            });
          })
          .catch(() => {});
      } else {
        setUnreadSummary({ conversationUnreadCounts: [], unreadConversationCount: 0 });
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
