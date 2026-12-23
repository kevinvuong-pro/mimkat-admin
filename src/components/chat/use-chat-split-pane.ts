'use client';

import {
  useRef,
  useState,
  useEffect,
  useCallback,
  type RefObject,
  useSyncExternalStore,
  type PointerEvent as ReactPointerEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';

const CHAT_LIST_DEFAULT_WIDTH = 320;
const CHAT_MESSAGES_MIN_WIDTH = 360;
export const CHAT_LIST_MAX_WIDTH = 520;
export const CHAT_LIST_MIN_WIDTH = 220;
const CHAT_LIST_WIDTH_STORAGE_KEY = 'gia-pha:chat-list-width';

const chatListWidthListeners = new Set<() => void>();

function subscribeChatListWidth(callback: () => void) {
  chatListWidthListeners.add(callback);
  window.addEventListener('storage', callback);
  return () => {
    chatListWidthListeners.delete(callback);
    window.removeEventListener('storage', callback);
  };
}

function getChatListWidthSnapshot() {
  try {
    const saved = window.localStorage.getItem(CHAT_LIST_WIDTH_STORAGE_KEY);
    if (!saved) return CHAT_LIST_DEFAULT_WIDTH;
    const parsed = Number(saved);
    if (!Number.isFinite(parsed)) return CHAT_LIST_DEFAULT_WIDTH;
    return Math.round(Math.min(CHAT_LIST_MAX_WIDTH, Math.max(CHAT_LIST_MIN_WIDTH, parsed)));
  } catch {
    return CHAT_LIST_DEFAULT_WIDTH;
  }
}

function setStoredChatListWidth(width: number) {
  try {
    window.localStorage.setItem(CHAT_LIST_WIDTH_STORAGE_KEY, String(Math.round(width)));
  } catch {
    // Ignore storage access failures.
  }
  chatListWidthListeners.forEach((listener) => listener());
}

export function useChatSplitPane(workspaceRef: RefObject<null | HTMLElement>) {
  const dragCleanupRef = useRef<null | (() => void)>(null);

  const [draggingChatListWidth, setDraggingChatListWidth] = useState<null | number>(null);

  const persistedChatListWidth = useSyncExternalStore(
    subscribeChatListWidth,
    getChatListWidthSnapshot,
    () => CHAT_LIST_DEFAULT_WIDTH,
  );

  const clampChatListWidth = useCallback(
    (rawWidth: number) => {
      const containerWidth = workspaceRef.current?.getBoundingClientRect().width ?? 0;
      const maxWidth =
        containerWidth > 0
          ? Math.min(
              CHAT_LIST_MAX_WIDTH,
              Math.max(CHAT_LIST_MIN_WIDTH, containerWidth - CHAT_MESSAGES_MIN_WIDTH),
            )
          : CHAT_LIST_MAX_WIDTH;
      return Math.round(Math.min(maxWidth, Math.max(CHAT_LIST_MIN_WIDTH, rawWidth)));
    },
    [workspaceRef],
  );
  const resetChatListWidth = useCallback(() => {
    setStoredChatListWidth(clampChatListWidth(CHAT_LIST_DEFAULT_WIDTH));
  }, [clampChatListWidth]);

  useEffect(() => () => dragCleanupRef.current?.(), []);

  const chatListWidth = draggingChatListWidth ?? persistedChatListWidth;
  const isResizingSplit = draggingChatListWidth !== null;

  const handleSplitResizeStart = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (event.button !== 0) return;
      event.preventDefault();

      const container = workspaceRef.current;
      if (!container) return;

      let latestWidth = chatListWidth;
      const prevCursor = document.body.style.cursor;
      const prevUserSelect = document.body.style.userSelect;

      setDraggingChatListWidth(latestWidth);
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';

      const handlePointerMove = (moveEvent: PointerEvent) => {
        const rect = container.getBoundingClientRect();
        latestWidth = clampChatListWidth(moveEvent.clientX - rect.left);
        setDraggingChatListWidth(latestWidth);
      };

      const cleanupListeners = () => {
        document.body.style.cursor = prevCursor;
        document.body.style.userSelect = prevUserSelect;
        window.removeEventListener('pointermove', handlePointerMove);
        window.removeEventListener('pointerup', handlePointerEnd);
        window.removeEventListener('pointercancel', handlePointerEnd);
        dragCleanupRef.current = null;
      };

      const handlePointerEnd = () => {
        setStoredChatListWidth(latestWidth);
        setDraggingChatListWidth(null);
        cleanupListeners();
      };

      dragCleanupRef.current?.();
      dragCleanupRef.current = cleanupListeners;
      window.addEventListener('pointermove', handlePointerMove);
      window.addEventListener('pointerup', handlePointerEnd);
      window.addEventListener('pointercancel', handlePointerEnd);
    },
    [chatListWidth, clampChatListWidth, workspaceRef],
  );

  const handleSplitResizeKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLDivElement>) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight' && event.key !== 'Home') return;
      event.preventDefault();
      const nextWidth =
        event.key === 'Home'
          ? clampChatListWidth(CHAT_LIST_DEFAULT_WIDTH)
          : clampChatListWidth(chatListWidth + (event.key === 'ArrowRight' ? 16 : -16));
      setStoredChatListWidth(nextWidth);
    },
    [chatListWidth, clampChatListWidth],
  );

  return {
    chatListWidth,
    isResizingSplit,
    resetChatListWidth,
    handleSplitResizeStart,
    handleSplitResizeKeyDown,
  };
}
