'use client';

import {
  useState,
  useEffect,
  useContext,
  createContext,
  createElement,
  type ReactNode,
} from 'react';
import { io, type Socket } from 'socket.io-client';

import { apiClient } from '@/lib/api/api-client';
import { hasPermission } from '@/lib/auth/permissions';
import { getAccessToken } from '@/lib/auth/auth-token-storage';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';

interface ChatSocketState {
  connected: boolean;
  socket: Socket | null;
  connectionFailed: boolean;
}

const ChatSocketContext = createContext<ChatSocketState | null>(null);

function useChatSocketConnection(): ChatSocketState {
  const currentUser = useCurrentUserStore((state) => state.currentUser);
  const permissions = currentUser?.permissions ?? [];
  const canConnectChatSocket =
    Boolean(currentUser) &&
    (hasPermission(permissions, 'chat', 'read') ||
      hasPermission(permissions, 'chat', 'send') ||
      hasPermission(permissions, 'chat', 'call') ||
      hasPermission(permissions, 'notifications', 'read'));

  const [connected, setConnected] = useState(false);
  const [socket, setSocket] = useState<Socket | null>(null);
  const [connectionFailed, setConnectionFailed] = useState(!process.env.NEXT_PUBLIC_API_URL);

  useEffect(() => {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL;
    if (!apiUrl || !canConnectChatSocket) return;

    const connection = io(`${apiUrl}/chat`, {
      reconnection: true,
      reconnectionDelayMax: 5000,
      reconnectionAttempts: Infinity,
      transports: ['websocket', 'polling'],
      auth: (callback) => callback({ token: getAccessToken() }),
    });
    let refreshingSession = false;
    const refreshSession = () => {
      if (refreshingSession) return;
      refreshingSession = true;
      void apiClient
        .get('/users/me')
        .then(() => {
          if (!connection.active) connection.connect();
        })
        .catch(() => setConnectionFailed(true))
        .finally(() => {
          refreshingSession = false;
        });
    };
    const onConnect = () => {
      setSocket(connection);
      setConnected(true);
      setConnectionFailed(false);
    };
    const onDisconnect = (reason: string) => {
      setConnected(false);
      if (reason === 'io server disconnect') refreshSession();
    };
    const onConnectError = () => {
      setConnected(false);
      setConnectionFailed(true);
      refreshSession();
    };
    connection.on('connect', onConnect);
    connection.on('disconnect', onDisconnect);
    connection.on('connect_error', onConnectError);
    return () => {
      connection.off('connect', onConnect);
      connection.off('disconnect', onDisconnect);
      connection.off('connect_error', onConnectError);
      connection.disconnect();
    };
  }, [canConnectChatSocket]);

  return {
    socket: canConnectChatSocket ? socket : null,
    connected: canConnectChatSocket && connected,
    connectionFailed:
      !process.env.NEXT_PUBLIC_API_URL || (canConnectChatSocket && connectionFailed),
  };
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
