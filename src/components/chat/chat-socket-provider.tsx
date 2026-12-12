'use client';

import {
  useMemo,
  useState,
  useEffect,
  useContext,
  createContext,
  createElement,
  type ReactNode,
} from 'react';
import { io, type Socket } from 'socket.io-client';
import { useQueryClient } from '@tanstack/react-query';

import { getMe } from '@/services/users';
import { hasPermission } from '@/lib/auth/permissions';
import { getAccessToken } from '@/lib/auth/auth-token-storage';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';

interface ChatSocketState {
  connected: boolean;
  socket: null | Socket;
  connectionFailed: boolean;
}

const ChatSocketContext = createContext<null | ChatSocketState>(null);
const SESSION_REFRESH_COOLDOWN_MS = 5_000;

const hasChatSocketPermission = (permissions: string[]) =>
  hasPermission(permissions, 'chat', 'read') ||
  hasPermission(permissions, 'chat', 'send') ||
  hasPermission(permissions, 'chat', 'call') ||
  hasPermission(permissions, 'notifications', 'read');

function useChatSocketConnection(): ChatSocketState {
  const queryClient = useQueryClient();

  const currentUser = useCurrentUserStore((state) => state.currentUser);

  const [connected, setConnected] = useState(false);
  const [socket, setSocket] = useState<null | Socket>(null);
  const [connectionFailed, setConnectionFailed] = useState(!process.env.NEXT_PUBLIC_API_URL);

  const currentUserId = currentUser?.id;
  const permissions = currentUser?.permissions ?? [];
  const canConnectChatSocket = Boolean(currentUserId) && hasChatSocketPermission(permissions);

  useEffect(() => {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL;
    if (!apiUrl || !canConnectChatSocket || !currentUserId) return;

    let disposed = false;
    let lastRefreshAt = 0;
    const connection = io(`${apiUrl}/chat`, {
      reconnection: true,
      reconnectionDelayMax: 5000,
      reconnectionAttempts: Infinity,
      transports: ['websocket', 'polling'],
      auth: (callback) => callback({ token: getAccessToken() }),
    });
    let refreshingSession = false;
    let refreshTimer: null | ReturnType<typeof setTimeout> = null;
    const getRefreshDelayMs = () => {
      const isHidden = typeof document !== 'undefined' && document.visibilityState === 'hidden';
      return isHidden
        ? 500 + Math.floor(Math.random() * 1000)
        : 50 + Math.floor(Math.random() * 150);
    };
    const refreshSession = () => {
      if (refreshingSession || disposed) return;
      const now = Date.now();
      if (now - lastRefreshAt < SESSION_REFRESH_COOLDOWN_MS) return;
      lastRefreshAt = now;
      refreshingSession = true;
      refreshTimer = setTimeout(() => {
        refreshTimer = null;
        if (disposed) {
          refreshingSession = false;
          return;
        }
        void getMe()
          .then((me) => {
            if (disposed) return;
            queryClient.setQueryData(['getMe'], me);
            if (Array.isArray(me.permissions) && !hasChatSocketPermission(me.permissions)) {
              connection.disconnect();
              return;
            }
            if (!connection.active) connection.connect();
          })
          .catch(() => {
            if (!disposed) setConnectionFailed(true);
          })
          .finally(() => {
            refreshingSession = false;
          });
      }, getRefreshDelayMs());
    };
    const onConnect = () => {
      if (disposed) return;
      setSocket(connection);
      setConnected(true);
      setConnectionFailed(false);
    };
    const onDisconnect = (reason: string) => {
      if (disposed) return;
      setConnected(false);
      if (reason === 'io server disconnect') refreshSession();
    };
    const onConnectError = () => {
      if (disposed) return;
      setConnected(false);
      setConnectionFailed(true);
      refreshSession();
    };
    connection.on('connect', onConnect);
    connection.on('disconnect', onDisconnect);
    connection.on('connect_error', onConnectError);
    return () => {
      disposed = true;
      if (refreshTimer) {
        clearTimeout(refreshTimer);
        refreshTimer = null;
      }
      connection.off('connect', onConnect);
      connection.off('disconnect', onDisconnect);
      connection.off('connect_error', onConnectError);
      connection.disconnect();
      setSocket(null);
      setConnected(false);
    };
  }, [canConnectChatSocket, currentUserId, queryClient]);

  return useMemo(
    () => ({
      connected: canConnectChatSocket && connected,
      socket: canConnectChatSocket ? socket : null,
      connectionFailed:
        !process.env.NEXT_PUBLIC_API_URL || (canConnectChatSocket && connectionFailed),
    }),
    [canConnectChatSocket, socket, connected, connectionFailed],
  );
}

export function ChatSocketProvider({ children }: { children: ReactNode }) {
  const state = useChatSocketConnection();

  return createElement(ChatSocketContext.Provider, { value: state }, children);
}

export function useChatSocket() {
  const state = useContext(ChatSocketContext);

  if (!state) throw new Error('useChatSocket must be used within ChatSocketProvider');
  return state;
}
