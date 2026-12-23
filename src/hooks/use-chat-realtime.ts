'use client';

import { toast } from 'sonner';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { useRef, useEffect, useCallback } from 'react';

import type { ChatMessage } from '@/types';
import { getUnreadSummary } from '@/services/chat';
import { resolveSameOriginPath } from '@/lib/utils';
import { useI18n } from '@/providers/i18n-provider';
import { hasPermission } from '@/lib/auth/permissions';
import { prependChatMessageToCache } from '@/lib/chat/chat-cache';
import { getUnreadNotificationCount } from '@/services/notifications';
import { useChatSocket } from '@/components/chat/chat-socket-provider';
import { useChatUnreadStore } from '@/stores/chat-unread/chat-unread-provider';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';

export function useChatRealtime() {
  const router = useRouter();

  const { t } = useI18n();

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

  const lastUnreadSyncAtRef = useRef(0);
  const activeConversationIdRef = useRef(activeConversationId);

  useEffect(() => {
    activeConversationIdRef.current = activeConversationId;
  }, [activeConversationId]);

  const refreshChatUnreadSummary = useCallback(() => {
    void getUnreadSummary()
      .then((summary) => {
        setUnreadSummary({
          unreadConversationCount: summary.unreadConversationCount ?? 0,
          conversationUnreadCounts: summary.conversationUnreadCounts ?? [],
        });
      })
      .catch(() => {});
  }, [setUnreadSummary]);
  const handleNotificationNew = useCallback(
    (payload?: {
      id?: string;
      url?: null | string;
      body?: null | string;
      title?: null | string;
    }) => {
      incrementNotificationUnread();
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });

      if (payload?.title) {
        const safePath = resolveSameOriginPath(payload.url ?? undefined);
        const toastId = payload.id ? `notification-${payload.id}` : undefined;
        toast(payload.title, {
          id: toastId,
          description: payload.body ?? undefined,
          ...(safePath
            ? {
                action: {
                  label: t.chat.view,
                  onClick: () => {
                    if (toastId) toast.dismiss(toastId);
                    router.push(safePath);
                  },
                },
              }
            : {}),
        });
      }
    },
    [incrementNotificationUnread, queryClient, router, t.chat.view],
  );
  const handleConversationUpdated = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] });
  }, [queryClient]);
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

  const handleMessageNew = useCallback(
    (payload: { unreadCount: number; message: ChatMessage; conversationId: string }) => {
      const { message, unreadCount, conversationId } = payload;

      const isHidden = document.visibilityState !== 'visible';
      const senderName =
        message.sender?.fullName || message.sender?.username || t.chat.otherParticipant;
      const isOwnMessage = message.senderId === (currentUserId ?? '');
      const isViewingConversation = activeConversationIdRef.current === conversationId;

      if (isOwnMessage || (isViewingConversation && !isHidden)) {
        markConversationReadStore(conversationId);
      } else {
        setConversationUnread(conversationId, unreadCount);
      }

      prependChatMessageToCache(queryClient, conversationId, message);
      void queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] });

      if (!isOwnMessage && !isViewingConversation) {
        toast(`${senderName}: ${message.content}`, {
          className: 'chat-realtime-toast',
          id: `chat-message-${message.id}`,
          action: {
            label: t.chat.view,
            onClick: () => {
              toast.dismiss(`chat-message-${message.id}`);
              if (typeof window !== 'undefined') {
                router.push(`/messages?conversation=${encodeURIComponent(conversationId)}`);
              }
            },
          },
          ...(isHidden ? { icon: '💬' } : {}),
        });
      }
    },
    [
      router,
      setConversationUnread,
      markConversationReadStore,
      queryClient,
      currentUserId,
      t.chat.otherParticipant,
      t.chat.view,
    ],
  );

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
      toast(t.chat.newConversation, {
        className: 'chat-realtime-toast',
        id: `chat-conversation-${conversation.id}`,
        action: {
          label: t.chat.view,
          onClick: () => {
            toast.dismiss(`chat-conversation-${conversation.id}`);
            if (typeof window !== 'undefined') {
              router.push(`/messages?conversation=${encodeURIComponent(conversation.id)}`);
            }
          },
        },
      });
    },
    [
      router,
      queryClient,
      refreshChatUnreadSummary,
      currentUserId,
      t.chat.newConversation,
      t.chat.view,
    ],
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
        void getUnreadNotificationCount()
          .then((result) => {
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
      socket.on('conversation:read', handleConversationChange);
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
        socket.off('conversation:read', handleConversationChange);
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

  useEffect(() => {
    syncUnreadCounts(true);
  }, [syncUnreadCounts]);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    const handleSwPush = (event: MessageEvent<{ type?: string }>) => {
      if (event.data?.type !== 'GIAPHA_PUSH_NOTIFICATION' || !canReadNotifications) return;
      void getUnreadNotificationCount()
        .then((result) => {
          setNotificationUnreadCount(result?.unreadCount ?? 0);
        })
        .catch(() => {});
    };
    navigator.serviceWorker.addEventListener('message', handleSwPush);
    return () => navigator.serviceWorker.removeEventListener('message', handleSwPush);
  }, [canReadNotifications, setNotificationUnreadCount]);
}
