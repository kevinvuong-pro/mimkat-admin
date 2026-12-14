'use client';

import {
  useRef,
  useMemo,
  useState,
  useEffect,
  useCallback,
  type FormEvent,
  type CSSProperties,
  useSyncExternalStore,
  type PointerEvent as ReactPointerEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import {
  X,
  Check,
  Users,
  Video,
  Search,
  Settings,
  UserPlus,
  ArrowLeft,
  LoaderCircle,
  MessageCircle,
} from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { useQuery, useMutation, useQueryClient, useInfiniteQuery } from '@tanstack/react-query';

import {
  getConversation,
  searchChatUsers,
  sendChatMessage,
  listChatMessages,
  listConversations,
  markConversationRead,
  addConversationMembers,
  createGroupConversation,
  deleteGroupConversation,
  updateGroupConversation,
  createDirectConversation,
  removeConversationMember,
} from '@/services/chat';
import {
  displayUser,
  CHAT_PAGE_SIZE,
  addMessageToCache,
  formatConversationTime,
  formatMessageDateLabel,
} from '@/components/chat/chat-utils';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useI18n } from '@/providers/i18n-provider';
import { PageHeader } from '@/components/ui/page-header';
import { getIntlLocale } from '@/lib/formatting/formatters';
import { useChatCall } from '@/components/chat/chat-call-provider';
import { getNextPageParam, DEFAULT_AVATAR_URL } from '@/lib/utils';
import { useChatSocket } from '@/components/chat/chat-socket-provider';
import { EmptyState, ErrorState } from '@/components/ui/state-display';
import type { ChatUser, ChatMessage, ChatConversation } from '@/types';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { ChatMessageComposer } from '@/components/chat/chat-message-composer';
import { ChatWorkspaceSheets } from '@/components/chat/chat-workspace-sheets';
import { useChatUnreadStore } from '@/stores/chat-unread/chat-unread-provider';
import { Tabs, TabsList, TabsContent, TabsTrigger } from '@/components/ui/tabs';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

const PAGE_SIZE = CHAT_PAGE_SIZE;
const CHAT_LIST_MIN_WIDTH = 220;
const CHAT_LIST_MAX_WIDTH = 520;
const CHAT_LIST_DEFAULT_WIDTH = 320;
const CHAT_MESSAGES_MIN_WIDTH = 360;
const CHAT_LIST_WIDTH_STORAGE_KEY = 'mimkat:chat-list-width';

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

interface ChatWorkspaceProps {
  canCall: boolean;
  currentUserId: string;
  isSystemAdmin: boolean;
  canManageGroups: boolean;
  canSendMessages: boolean;
  initialConversationId?: string;
}

export function ChatWorkspace({
  canCall,
  currentUserId,
  isSystemAdmin,
  canManageGroups,
  canSendMessages,
  initialConversationId,
}: ChatWorkspaceProps) {
  const { t, locale } = useI18n();

  const router = useRouter();

  const pathname = usePathname();

  const queryClient = useQueryClient();

  const searchParams = useSearchParams();

  const { socket, connected, connectionFailed } = useChatSocket();

  const { startCall, callActive, callConversationId } = useChatCall();

  const listRef = useRef<HTMLDivElement>(null);
  const workspaceRef = useRef<HTMLElement>(null);
  const membersRef = useRef<HTMLDivElement>(null);
  const contactsRef = useRef<HTMLDivElement>(null);
  const messagesRef = useRef<HTMLDivElement>(null);
  const groupSearchRef = useRef<HTMLDivElement>(null);
  const dragCleanupRef = useRef<null | (() => void)>(null);
  const markingReadIdsRef = useRef<Set<string>>(new Set());
  const shownDeepLinkErrorRef = useRef<null | string>(null);
  const scrolledConversationIdRef = useRef<null | string>(null);
  const prependScrollAnchorRef = useRef<null | { scrollTop: number; scrollHeight: number }>(null);

  const [search, setSearch] = useState('');
  const [selection, setSelection] = useState<{
    hasUserSelection: boolean;
    conversation: null | ChatConversation;
  }>({
    conversation: null,
    hasUserSelection: false,
  });
  const [groupTitle, setGroupTitle] = useState('');
  const [activeDialog, setActiveDialog] = useState<
    null | 'members' | 'create-group' | 'find-conversations'
  >(null);
  const [groupTitleDraft, setGroupTitleDraft] = useState('');
  const [submittedSearch, setSubmittedSearch] = useState('');
  const [manageGroupOpen, setManageGroupOpen] = useState(false);
  const [selectedMembers, setSelectedMembers] = useState<ChatUser[]>([]);
  const [visibleMemberCount, setVisibleMemberCount] = useState(PAGE_SIZE);
  const [deleteGroupDialogOpen, setDeleteGroupDialogOpen] = useState(false);
  const [prevInitialId, setPrevInitialId] = useState(initialConversationId);
  const [membersDialogTab, setMembersDialogTab] = useState<'add' | 'members'>('members');
  const [draggingChatListWidth, setDraggingChatListWidth] = useState<null | number>(null);
  const [searchResultsTab, setSearchResultsTab] = useState<'groups' | 'people'>('people');

  const persistedChatListWidth = useSyncExternalStore(
    subscribeChatListWidth,
    getChatListWidthSnapshot,
    () => CHAT_LIST_DEFAULT_WIDTH,
  );

  const clampChatListWidth = useCallback((rawWidth: number) => {
    const containerWidth = workspaceRef.current?.getBoundingClientRect().width ?? 0;
    const maxWidth =
      containerWidth > 0
        ? Math.min(
            CHAT_LIST_MAX_WIDTH,
            Math.max(CHAT_LIST_MIN_WIDTH, containerWidth - CHAT_MESSAGES_MIN_WIDTH),
          )
        : CHAT_LIST_MAX_WIDTH;
    return Math.round(Math.min(maxWidth, Math.max(CHAT_LIST_MIN_WIDTH, rawWidth)));
  }, []);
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
    [chatListWidth, clampChatListWidth],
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

  if (prevInitialId !== initialConversationId) {
    setPrevInitialId(initialConversationId);
    if (selection.hasUserSelection) {
      setSelection((current) => ({
        hasUserSelection: false,
        conversation:
          current.conversation?.id === initialConversationId ? current.conversation : null,
      }));
    }
  }

  const syncConversationUrl = useCallback(
    (conversationId: null | string) => {
      const params = new URLSearchParams(searchParams.toString());
      if (conversationId) {
        params.set('conversation', conversationId);
      } else {
        params.delete('conversation');
      }
      const nextQuery = params.toString();
      const nextUrl = nextQuery ? `${pathname}?${nextQuery}` : pathname;
      const currentQuery = searchParams.toString();
      const currentUrl = currentQuery ? `${pathname}?${currentQuery}` : pathname;
      if (nextUrl !== currentUrl) {
        router.replace(nextUrl, { scroll: false });
      }
    },
    [pathname, router, searchParams],
  );

  const setSelectedConversation = useCallback(
    (conversation: null | ChatConversation) => {
      setSelection({
        conversation,
        hasUserSelection: true,
      });
      syncConversationUrl(conversation?.id ?? null);
    },
    [syncConversationUrl],
  );

  const text = t.chat;

  const conversationUnreadCounts = useChatUnreadStore((state) => state.conversationUnreadCounts);
  const markConversationReadStore = useChatUnreadStore((state) => state.markConversationRead);
  const setActiveConversationIdStore = useChatUnreadStore((state) => state.setActiveConversationId);

  const conversationUnreadMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const entry of conversationUnreadCounts) {
      map.set(entry.conversationId, entry.unreadCount);
    }
    return map;
  }, [conversationUnreadCounts]);

  const markConversationReadHandler = useCallback(
    async (conversationId: string) => {
      if (markingReadIdsRef.current.has(conversationId)) return;
      markingReadIdsRef.current.add(conversationId);
      try {
        await markConversationRead({ conversationId });
        markConversationReadStore(conversationId);
        void queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] });
      } catch {
        // Ignore transient mark-read failures; unread state will re-sync on next interaction
      } finally {
        markingReadIdsRef.current.delete(conversationId);
      }
    },
    [markConversationReadStore, queryClient],
  );

  const conversationsQuery = useInfiniteQuery({
    initialPageParam: 1,
    queryKey: ['chat', 'conversations'],
    queryFn: ({ pageParam }) => listConversations({ page: pageParam, limit: PAGE_SIZE }),
    getNextPageParam,
  });
  const contactsQuery = useInfiniteQuery({
    initialPageParam: 1,
    queryKey: ['chat', 'users', submittedSearch],
    enabled:
      (activeDialog === 'create-group' && canManageGroups) ||
      (activeDialog === 'find-conversations' && canSendMessages) ||
      (activeDialog === 'members' && canManageGroups && membersDialogTab === 'add'),
    queryFn: ({ pageParam }) =>
      searchChatUsers({
        page: pageParam,
        limit: PAGE_SIZE,
        ...(submittedSearch && { search: submittedSearch }),
      }),
    getNextPageParam,
  });
  const groupConversationsQuery = useInfiniteQuery({
    initialPageParam: 1,
    enabled: activeDialog === 'find-conversations',
    queryKey: ['chat', 'conversations', 'search', 'GROUP', submittedSearch],
    queryFn: ({ pageParam }) =>
      listConversations({
        type: 'GROUP',
        page: pageParam,
        limit: PAGE_SIZE,
        ...(submittedSearch && { search: submittedSearch }),
      }),
    getNextPageParam,
  });
  const conversations = useMemo(
    () => conversationsQuery.data?.pages.flatMap((page) => page.items) ?? [],
    [conversationsQuery.data],
  );
  const searchedGroups = useMemo(
    () => groupConversationsQuery.data?.pages.flatMap((page) => page.items) ?? [],
    [groupConversationsQuery.data],
  );
  const contacts = contactsQuery.data?.pages.flatMap((page) => page.items) ?? [];
  const targetConversationId = selection.hasUserSelection
    ? selection.conversation?.id
    : initialConversationId;
  const fallbackConversation =
    selection.conversation?.id === targetConversationId ? selection.conversation : null;
  const listMatchedConversation = conversations.find(
    (conversation) => conversation.id === targetConversationId,
  );
  const deepLinkedConversationQuery = useQuery({
    retry: false,
    queryKey: ['chat', 'conversation', targetConversationId],
    enabled: Boolean(targetConversationId && !listMatchedConversation && !fallbackConversation),
    queryFn: () => getConversation({ conversationId: targetConversationId! }),
  });
  const activeConversation =
    fallbackConversation ?? listMatchedConversation ?? deepLinkedConversationQuery.data ?? null;
  const activeConversationId = activeConversation?.id ?? null;
  const messagesQuery = useInfiniteQuery({
    initialPageParam: 1,
    enabled: Boolean(activeConversationId),
    queryKey: ['chat', 'messages', activeConversationId],
    queryFn: ({ pageParam }) =>
      listChatMessages({
        page: pageParam,
        limit: PAGE_SIZE,
        conversationId: activeConversationId!,
      }),
    getNextPageParam,
  });
  const messages = useMemo(() => {
    const seen = new Set<string>();
    const flat = messagesQuery.data?.pages.flatMap((page) => page.items) ?? [];
    const unique: ChatMessage[] = [];
    for (const item of flat) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      unique.push(item);
    }
    return unique.reverse();
  }, [messagesQuery.data]);
  const firstMessageId = messages[0]?.id;
  const lastMessageId = messages.at(-1)?.id;
  const visibleMembers = activeConversation?.members.slice(0, visibleMemberCount) ?? [];
  const activePeer =
    activeConversation?.type === 'DIRECT'
      ? activeConversation.members.find((member) => member.userId !== currentUserId)?.user
      : undefined;
  const activePeerHref = activePeer
    ? `/${encodeURIComponent(activePeer.username || activePeer.id)}`
    : undefined;
  const conversationLabel = (conversation: ChatConversation) => {
    if (conversation.type === 'GROUP') return conversation.title || text.group;
    const peer = conversation.members.find((member) => member.userId !== currentUserId)?.user;
    return peer ? displayUser(peer) : text.privateChat;
  };

  const {
    isLoading: loadingMessages,
    hasNextPage: hasMoreMessages,
    fetchNextPage: fetchMoreMessages,
    isFetchingNextPage: fetchingMoreMessages,
  } = messagesQuery;
  const {
    hasNextPage: hasMoreContacts,
    fetchNextPage: fetchMoreContacts,
    isFetchingNextPage: fetchingMoreContacts,
  } = contactsQuery;
  const {
    hasNextPage: hasMoreSearchedGroups,
    fetchNextPage: fetchMoreSearchedGroups,
    isFetchingNextPage: fetchingMoreSearchedGroups,
  } = groupConversationsQuery;
  const {
    isLoading: loadingConversations,
    hasNextPage: hasMoreConversations,
    fetchNextPage: fetchMoreConversations,
    isFetchingNextPage: fetchingMoreConversations,
  } = conversationsQuery;

  const sendMessageMutation = useMutation({ mutationFn: sendChatMessage });
  const addMembersMutation = useMutation({ mutationFn: addConversationMembers });
  const createGroupMutation = useMutation({ mutationFn: createGroupConversation });
  const updateGroupMutation = useMutation({ mutationFn: updateGroupConversation });
  const deleteGroupMutation = useMutation({ mutationFn: deleteGroupConversation });
  const createDirectMutation = useMutation({ mutationFn: createDirectConversation });
  const removeMemberMutation = useMutation({ mutationFn: removeConversationMember });

  const selectConversation = useCallback(
    (conversation: ChatConversation) => {
      setSelectedConversation(conversation);
      setGroupTitleDraft(conversation.title ?? '');
    },
    [setSelectedConversation],
  );

  useEffect(() => {
    if (!targetConversationId) {
      shownDeepLinkErrorRef.current = null;
      return;
    }
    if (!deepLinkedConversationQuery.isError) return;
    if (shownDeepLinkErrorRef.current !== targetConversationId) {
      shownDeepLinkErrorRef.current = targetConversationId;
      toast.error(
        deepLinkedConversationQuery.error instanceof Error
          ? deepLinkedConversationQuery.error.message
          : text.actionError,
      );
    }
    syncConversationUrl(null);
  }, [
    deepLinkedConversationQuery.error,
    deepLinkedConversationQuery.isError,
    syncConversationUrl,
    targetConversationId,
    text.actionError,
  ]);
  useEffect(() => {
    setActiveConversationIdStore(activeConversationId ?? null);
    return () => {
      setActiveConversationIdStore(null);
    };
  }, [activeConversationId, setActiveConversationIdStore]);

  useEffect(() => {
    if (!activeConversation) return;
    const unreadCount = conversationUnreadMap.get(activeConversation.id) ?? 0;
    if (unreadCount > 0) {
      void markConversationReadHandler(activeConversation.id);
    }
  }, [activeConversation, conversationUnreadMap, markConversationReadHandler]);

  useEffect(() => {
    if (!socket) return;
    const handleConversationChange = (payload: { conversationId: string }) => {
      if (payload.conversationId === activeConversationId) {
        setSelectedConversation(null);
      }
    };
    socket.on('conversation:removed', handleConversationChange);
    socket.on('conversation:deleted', handleConversationChange);
    return () => {
      socket.off('conversation:removed', handleConversationChange);
      socket.off('conversation:deleted', handleConversationChange);
    };
  }, [socket, activeConversationId, setSelectedConversation]);

  useEffect(() => {
    const element = listRef.current;
    if (!element || !hasMoreConversations) return;
    const sentinel = element.querySelector('[data-chat-list-sentinel]');
    if (!sentinel) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !fetchingMoreConversations) {
          void fetchMoreConversations();
        }
      },
      { root: element },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMoreConversations, fetchingMoreConversations, fetchMoreConversations]);

  useEffect(() => {
    const element = contactsRef.current;
    if (!element || !hasMoreContacts) return;
    const sentinel = element.querySelector('[data-chat-list-sentinel]');
    if (!sentinel) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !fetchingMoreContacts) {
          void fetchMoreContacts();
        }
      },
      { root: element },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [
    activeDialog,
    contacts.length,
    membersDialogTab,
    searchResultsTab,
    submittedSearch,
    hasMoreContacts,
    fetchingMoreContacts,
    fetchMoreContacts,
  ]);

  useEffect(() => {
    const element = groupSearchRef.current;
    if (!element || !hasMoreSearchedGroups) return;
    const sentinel = element.querySelector('[data-group-search-sentinel]');
    if (!sentinel) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !fetchingMoreSearchedGroups) {
          void fetchMoreSearchedGroups();
        }
      },
      { root: element },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [
    activeDialog,
    searchResultsTab,
    searchedGroups.length,
    submittedSearch,
    hasMoreSearchedGroups,
    fetchingMoreSearchedGroups,
    fetchMoreSearchedGroups,
  ]);

  useEffect(() => {
    if (!socket || !activeConversationId) return;
    const conversationId = activeConversationId;
    const joinRoom = () => socket.emit('conversation:join', { conversationId });
    joinRoom();
    socket.on('connect', joinRoom);
    return () => {
      socket.emit('conversation:leave', { conversationId });
      socket.off('connect', joinRoom);
    };
  }, [socket, activeConversationId]);
  useEffect(() => {
    const element = messagesRef.current;
    const currentId = activeConversation?.id ?? null;
    if (!element || !currentId) {
      scrolledConversationIdRef.current = null;
      prependScrollAnchorRef.current = null;
      return;
    }

    const isNewConversation = scrolledConversationIdRef.current !== currentId;
    if (isNewConversation) {
      prependScrollAnchorRef.current = null;
      if (!lastMessageId) return;
      scrolledConversationIdRef.current = currentId;
      element.scrollTop = element.scrollHeight;
      const frame = window.requestAnimationFrame(() => {
        if (messagesRef.current && scrolledConversationIdRef.current === currentId) {
          messagesRef.current.scrollTop = messagesRef.current.scrollHeight;
        }
      });
      return () => window.cancelAnimationFrame(frame);
    }

    if (prependScrollAnchorRef.current) {
      const { scrollTop, scrollHeight } = prependScrollAnchorRef.current;
      prependScrollAnchorRef.current = null;
      element.scrollTop = scrollTop + (element.scrollHeight - scrollHeight);
      return;
    }

    if (!lastMessageId) return;
    const lastMessage = messages[messages.length - 1];
    const distanceFromBottom = element.scrollHeight - element.scrollTop - element.clientHeight;
    if (distanceFromBottom < 180 || lastMessage?.senderId === currentUserId) {
      element.scrollTop = element.scrollHeight;
    }
  }, [activeConversation?.id, firstMessageId, lastMessageId, messages, currentUserId]);
  const reportChatError = useCallback(
    (err: unknown) => {
      const message = err instanceof Error && err.message ? err.message : text.actionError;
      toast.error(message);
    },
    [text.actionError],
  );

  const openDirect = async (target: ChatUser) => {
    if (!canSendMessages) return;
    try {
      const conversation = await createDirectMutation.mutateAsync({ targetUserId: target.id });
      selectConversation(conversation);
      void queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] });
      closeDialog();
    } catch (err) {
      reportChatError(err);
    }
  };

  const submitGroup = async () => {
    if (!groupTitle.trim()) return;
    if (selectedMembers.length > 100) {
      toast.error(text.maxMembersError);
      return;
    }
    try {
      const conversation = await createGroupMutation.mutateAsync({
        title: groupTitle.trim(),
        memberIds: selectedMembers.map((member) => member.id),
      });
      selectConversation(conversation);
      closeDialog();
      void queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] });
    } catch (err) {
      reportChatError(err);
    }
  };

  const sendMessage = useCallback(
    async (content: string): Promise<boolean> => {
      if (!canSendMessages || !activeConversation) return false;
      const targetConversationId = activeConversation.id;
      try {
        const message = await sendMessageMutation.mutateAsync({
          content,
          conversationId: targetConversationId,
        });
        if (!addMessageToCache(queryClient, targetConversationId, message)) {
          void queryClient.invalidateQueries({
            queryKey: ['chat', 'messages', targetConversationId],
          });
        }
        return true;
      } catch (err) {
        reportChatError(err);
        return false;
      }
    },
    [activeConversation, canSendMessages, queryClient, reportChatError, sendMessageMutation],
  );

  const submitContactSearch = (event: FormEvent) => {
    event.preventDefault();
    setSubmittedSearch(search.trim());
  };

  const closeDialog = () => {
    setActiveDialog(null);
    setSearch('');
    setSubmittedSearch('');
    setSelectedMembers([]);
    setGroupTitle('');
    setMembersDialogTab('members');
    setSearchResultsTab('people');
  };

  const openDialog = (dialog: NonNullable<typeof activeDialog>) => {
    setSearch('');
    setSubmittedSearch('');
    setMembersDialogTab('members');
    setSearchResultsTab('people');
    if (dialog === 'create-group') {
      setGroupTitle('');
      setSelectedMembers([]);
    }
    if (dialog === 'members') setVisibleMemberCount(PAGE_SIZE);
    setActiveDialog(dialog);
  };

  const manageMember = async (contact: ChatUser) => {
    if (!activeConversation) return;
    const isMember = activeConversation.members.some((member) => member.userId === contact.id);
    try {
      const updated = isMember
        ? (await removeMemberMutation.mutateAsync({
            memberId: contact.id,
            conversationId: activeConversation.id,
          }),
          null)
        : await addMembersMutation.mutateAsync({
            memberIds: [contact.id],
            conversationId: activeConversation.id,
          });
      if (updated) {
        setSelectedConversation(updated);
        queryClient.setQueryData(['chat', 'conversation', updated.id], updated);
        setVisibleMemberCount((count) => Math.max(count, updated.members.length));
      } else {
        const nextConversation = {
          ...activeConversation,
          members: activeConversation.members.filter((member) => member.userId !== contact.id),
        };
        setSelectedConversation(nextConversation);
        queryClient.setQueryData(['chat', 'conversation', activeConversation.id], nextConversation);
      }
      void queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] });
    } catch (err) {
      reportChatError(err);
    }
  };

  const submitGroupTitle = async (event: FormEvent): Promise<boolean> => {
    event.preventDefault();
    if (!activeConversation || !groupTitleDraft.trim()) return false;
    try {
      const updated = await updateGroupMutation.mutateAsync({
        title: groupTitleDraft.trim(),
        conversationId: activeConversation.id,
      });
      setSelectedConversation(updated);
      queryClient.setQueryData(['chat', 'conversation', updated.id], updated);
      void queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] });
      toast.success(text.groupRenamed);
      return true;
    } catch (err) {
      reportChatError(err);
      return false;
    }
  };

  const removeGroup = async () => {
    if (!activeConversation) return;
    try {
      await deleteGroupMutation.mutateAsync({ conversationId: activeConversation.id });
      setDeleteGroupDialogOpen(false);
      setSelectedConversation(null);
      void queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] });
      toast.success(text.groupDeleted);
    } catch (err) {
      reportChatError(err);
    }
  };

  useEffect(() => {
    const element = messagesRef.current;
    const currentId = activeConversation?.id;
    if (!element || !currentId || !hasMoreMessages || !lastMessageId) return;
    const sentinel = element.querySelector('[data-chat-messages-sentinel]');
    if (!sentinel) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || fetchingMoreMessages) return;
        // Wait until the initial scroll-to-bottom for this conversation has run,
        // and only load older pages if the container is actually scrollable.
        if (scrolledConversationIdRef.current !== currentId) return;
        if (element.scrollHeight <= element.clientHeight || element.scrollTop > 80) return;
        prependScrollAnchorRef.current = {
          scrollTop: element.scrollTop,
          scrollHeight: element.scrollHeight,
        };
        void fetchMoreMessages().catch(() => {
          prependScrollAnchorRef.current = null;
        });
      },
      { root: element },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [
    hasMoreMessages,
    fetchingMoreMessages,
    fetchMoreMessages,
    activeConversation?.id,
    lastMessageId,
  ]);

  const toggleMember = (contact: ChatUser) =>
    setSelectedMembers((current) => {
      if (current.some((member) => member.id === contact.id)) {
        return current.filter((member) => member.id !== contact.id);
      }
      if (current.length >= 100) {
        toast.error(text.maxMembersError);
        return current;
      }
      return [...current, contact];
    });

  useEffect(() => {
    const element = membersRef.current;
    if (!element || activeDialog !== 'members' || !activeConversation) return;
    const sentinel = element.querySelector('[data-member-list-sentinel]');
    if (!sentinel || visibleMemberCount >= activeConversation.members.length) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisibleMemberCount((count) =>
            Math.min(count + PAGE_SIZE, activeConversation.members.length),
          );
        }
      },
      { root: element },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [
    activeConversation?.members.length,
    activeDialog,
    membersDialogTab,
    visibleMemberCount,
    activeConversation,
  ]);

  const renderContactPicker = (mode: 'add' | 'group') => {
    const visibleContacts =
      mode === 'add'
        ? contacts.filter(
            (contact) =>
              !activeConversation?.members.some((member) => member.userId === contact.id),
          )
        : contacts;

    return (
      <div ref={contactsRef} className="h-fit max-h-full overflow-y-auto rounded-md border">
        {visibleContacts.length > 0 && (
          <div>
            {visibleContacts.map((contact) => {
              const isSelected = selectedMembers.some((member) => member.id === contact.id);
              return (
                <div
                  key={contact.id}
                  className={`flex items-center gap-1 border-b px-2 transition-colors last:border-b-0 ${
                    mode === 'group' && isSelected ? 'bg-primary/5' : 'hover:bg-muted/50'
                  }`}
                >
                  {mode === 'group' ? (
                    <button
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => toggleMember(contact)}
                      className="flex min-w-0 flex-1 items-center gap-2 py-2 text-left text-sm"
                    >
                      <span
                        className={`flex size-4 shrink-0 items-center justify-center rounded border transition-colors ${
                          isSelected
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-input'
                        }`}
                      >
                        {isSelected && <Check className="size-3" />}
                      </span>
                      <Avatar className="ml-1 size-6 shrink-0">
                        <AvatarImage
                          alt={displayUser(contact)}
                          src={contact.avatar || DEFAULT_AVATAR_URL}
                        />
                        <AvatarFallback>
                          {contact.fullName?.[0] || contact.username?.[0] || '?'}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <span className="truncate">{displayUser(contact)}</span>
                        {contact.fullName && contact.username && (
                          <p className="text-muted-foreground truncate text-xs">
                            @{contact.username}
                          </p>
                        )}
                      </div>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={addMembersMutation.isPending}
                      onClick={() => void manageMember(contact)}
                      className="flex min-w-0 flex-1 items-center gap-2 py-2 text-left text-sm disabled:opacity-50"
                    >
                      <Avatar className="mr-1 size-6 shrink-0">
                        <AvatarImage
                          alt={displayUser(contact)}
                          src={contact.avatar || DEFAULT_AVATAR_URL}
                        />
                        <AvatarFallback>
                          {contact.fullName?.[0] || contact.username?.[0] || '?'}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <span className="truncate">{displayUser(contact)}</span>
                        {contact.fullName && contact.username && (
                          <p className="text-muted-foreground truncate text-xs">
                            @{contact.username}
                          </p>
                        )}
                      </div>
                      <UserPlus className="text-muted-foreground ml-auto size-4 shrink-0" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
        {hasMoreContacts && <div className="-mt-1 h-1" data-chat-list-sentinel />}
        {fetchingMoreContacts && (
          <LoaderCircle className="text-muted-foreground mx-auto my-2 size-4 animate-spin" />
        )}
        {contactsQuery.isLoading && (
          <p className="text-muted-foreground p-3 text-sm">{text.loading}</p>
        )}
        {!visibleContacts.length && !contactsQuery.isLoading && !fetchingMoreContacts && (
          <p className="text-muted-foreground p-3 text-sm">{text.noPeople}</p>
        )}
      </div>
    );
  };

  const renderConversationSearchResults = () => {
    const peopleTotal = contactsQuery.data?.pages[0]?.meta.total;
    const groupsTotal = groupConversationsQuery.data?.pages[0]?.meta.total;

    const renderGroupsList = () => (
      <div ref={groupSearchRef} className="h-fit max-h-full overflow-y-auto rounded-md border">
        {searchedGroups.length > 0 && (
          <div>
            {searchedGroups.map((group) => (
              <div
                key={group.id}
                className="hover:bg-muted/50 flex items-center gap-1 border-b px-2 last:border-b-0"
              >
                <button
                  type="button"
                  className="flex min-w-0 flex-1 items-center gap-2 py-2 text-left text-sm"
                  onClick={() => {
                    void selectConversation(group);
                    closeDialog();
                  }}
                >
                  <div className="bg-muted mr-1 flex size-6 shrink-0 items-center justify-center rounded-full">
                    <Users className="size-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate">{conversationLabel(group)}</p>
                    <p className="text-muted-foreground truncate text-xs">
                      {group.members.length} {text.members}
                    </p>
                  </div>
                  <MessageCircle className="text-muted-foreground ml-auto size-4 shrink-0" />
                </button>
              </div>
            ))}
          </div>
        )}
        {hasMoreSearchedGroups && <div className="-mt-1 h-1" data-group-search-sentinel />}
        {fetchingMoreSearchedGroups && (
          <LoaderCircle className="text-muted-foreground mx-auto my-2 size-4 animate-spin" />
        )}
        {groupConversationsQuery.isLoading && !searchedGroups.length && (
          <p className="text-muted-foreground p-3 text-sm">{text.loading}</p>
        )}
        {!searchedGroups.length &&
          !groupConversationsQuery.isLoading &&
          !fetchingMoreSearchedGroups && (
            <p className="text-muted-foreground p-3 text-sm">{text.noConversationsFound}</p>
          )}
      </div>
    );

    if (!canSendMessages) {
      return renderGroupsList();
    }

    return (
      <Tabs
        value={searchResultsTab}
        className="flex min-h-0 flex-1 flex-col gap-3"
        onValueChange={(value) => setSearchResultsTab(value as 'groups' | 'people')}
      >
        <TabsList className="grid w-full shrink-0 grid-cols-2">
          <TabsTrigger value="people">
            <span>{text.people}</span>
            {peopleTotal !== undefined && (
              <Badge variant="secondary" className="h-5 min-w-5 px-1.5 text-[11px]">
                {peopleTotal}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="groups">
            <span>{text.groups}</span>
            {groupsTotal !== undefined && (
              <Badge variant="secondary" className="h-5 min-w-5 px-1.5 text-[11px]">
                {groupsTotal}
              </Badge>
            )}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="people" className="mt-0 flex min-h-0 flex-1 flex-col overflow-hidden">
          <div ref={contactsRef} className="h-fit max-h-full overflow-y-auto rounded-md border">
            {contacts.length > 0 && (
              <div>
                {contacts.map((contact) => (
                  <div
                    key={contact.id}
                    className="hover:bg-muted/50 flex items-center gap-1 border-b px-2 last:border-b-0"
                  >
                    <button
                      type="button"
                      onClick={() => void openDirect(contact)}
                      className="flex min-w-0 flex-1 items-center gap-2 py-2 text-left text-sm"
                    >
                      <Avatar className="mr-1 size-6 shrink-0">
                        <AvatarImage
                          alt={displayUser(contact)}
                          src={contact.avatar || DEFAULT_AVATAR_URL}
                        />
                        <AvatarFallback>
                          {contact.fullName?.[0] || contact.username?.[0] || '?'}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <span className="truncate">{displayUser(contact)}</span>
                        {contact.fullName && contact.username && (
                          <p className="text-muted-foreground truncate text-xs">
                            @{contact.username}
                          </p>
                        )}
                      </div>
                      <MessageCircle className="text-muted-foreground ml-auto size-4 shrink-0" />
                    </button>
                  </div>
                ))}
              </div>
            )}
            {hasMoreContacts && <div className="-mt-1 h-1" data-chat-list-sentinel />}
            {fetchingMoreContacts && (
              <LoaderCircle className="text-muted-foreground mx-auto my-2 size-4 animate-spin" />
            )}
            {contactsQuery.isLoading && !contacts.length && (
              <p className="text-muted-foreground p-3 text-sm">{text.loading}</p>
            )}
            {!contacts.length && !contactsQuery.isLoading && !fetchingMoreContacts && (
              <p className="text-muted-foreground p-3 text-sm">{text.noPeople}</p>
            )}
          </div>
        </TabsContent>

        <TabsContent value="groups" className="mt-0 flex min-h-0 flex-1 flex-col overflow-hidden">
          {renderGroupsList()}
        </TabsContent>
      </Tabs>
    );
  };

  const renderSearchInput = (placeholder: string) => (
    <form className="relative" onSubmit={submitContactSearch}>
      <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
      <Input
        value={search}
        enterKeyHint="search"
        aria-label={placeholder}
        placeholder={placeholder}
        className="h-9 pr-8 pl-8 md:text-sm"
        onChange={(event) => setSearch(event.target.value)}
      />
      {(search || submittedSearch) && (
        <button
          type="button"
          aria-label={t.accessControl.clearSearch}
          onClick={() => {
            setSearch('');
            setSubmittedSearch('');
          }}
          className="text-muted-foreground hover:text-foreground absolute top-1/2 right-2 -translate-y-1/2 rounded-xs p-0.5"
        >
          <X className="size-3.5" />
        </button>
      )}
    </form>
  );

  const showConversationPane = Boolean(activeConversation || deepLinkedConversationQuery.isLoading);

  return (
    <div data-viewport-fit="true" className="flex min-h-0 min-w-0 flex-1 flex-col gap-4">
      <div className={showConversationPane ? 'hidden shrink-0 lg:block' : 'block shrink-0'}>
        <PageHeader
          title={text.title}
          description={text.description}
          icon={<MessageCircle className="size-5" />}
          actions={
            !connected ? (
              <Badge role="status" variant="warning" className="gap-1.5">
                <span className="bg-warning size-1.5 shrink-0 rounded-full" />
                {connectionFailed ? text.connectionFailed : text.reconnecting}
              </Badge>
            ) : undefined
          }
        />
      </div>

      <section
        ref={workspaceRef}
        style={{ '--chat-list-width': `${chatListWidth}px` } as CSSProperties}
        className="bg-card flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border shadow-xs lg:flex-row"
      >
        <aside
          className={`min-h-0 flex-1 flex-col lg:flex lg:h-full lg:w-[clamp(220px,var(--chat-list-width),calc(100%-360px))] lg:flex-none lg:shrink-0 ${
            showConversationPane ? 'hidden' : 'flex'
          }`}
        >
          <div className="flex h-15 shrink-0 items-center justify-between gap-2 border-b px-3">
            <h2 className="min-w-0 truncate text-sm font-semibold">{text.conversations}</h2>
            <div className="flex shrink-0 items-center gap-1">
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                title={text.findConversations}
                aria-label={text.findConversations}
                onClick={() => openDialog('find-conversations')}
              >
                <Search className="size-4" />
              </Button>
              {canManageGroups && (
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  title={text.createGroup}
                  aria-label={text.createGroup}
                  onClick={() => openDialog('create-group')}
                >
                  <Users className="size-4" />
                </Button>
              )}
            </div>
          </div>

          <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto">
            {loadingConversations && !conversations.length && (
              <div className="divide-y">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="flex items-center gap-3 px-3 py-3">
                    <Skeleton className="size-9 shrink-0 rounded-full" />
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <Skeleton className="h-3.5 w-28" />
                        <Skeleton className="h-3 w-10" />
                      </div>
                      <Skeleton className="h-3 w-40" />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {conversations.map((conversation) => {
              const latest = conversation.messages?.[0];
              const peer = conversation.members.find(
                (member) => member.userId !== currentUserId,
              )?.user;
              const label = conversationLabel(conversation);
              const isSelected = activeConversation?.id === conversation.id;
              const unreadCount = conversationUnreadMap.get(conversation.id) ?? 0;

              return (
                <button
                  title={label}
                  type="button"
                  aria-label={label}
                  key={conversation.id}
                  onClick={() => {
                    selectConversation(conversation);
                  }}
                  className={`hover:bg-muted/60 flex w-full flex-row items-center justify-start border-b border-l-2 px-3 py-3 text-left transition-colors last:border-b-0 lg:last:border-b ${
                    isSelected ? 'border-l-primary bg-primary/5' : 'border-l-transparent'
                  }`}
                >
                  {conversation.type === 'GROUP' ? (
                    <div className="bg-primary/10 text-primary mr-3 flex size-9 shrink-0 items-center justify-center rounded-full">
                      <Users className="size-4" />
                    </div>
                  ) : (
                    <Avatar className="mr-3 size-9 shrink-0">
                      <AvatarImage
                        alt={peer ? displayUser(peer) : ''}
                        src={peer?.avatar || DEFAULT_AVATAR_URL}
                      />
                      <AvatarFallback>
                        {peer?.fullName?.[0] || peer?.username?.[0] || '?'}
                      </AvatarFallback>
                    </Avatar>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`truncate text-sm ${
                          unreadCount > 0 ? 'font-semibold' : 'font-medium'
                        }`}
                      >
                        {label}
                      </span>
                      {latest?.createdAt && (
                        <time className="text-muted-foreground shrink-0 text-[11px] tabular-nums">
                          {formatConversationTime(latest.createdAt, locale)}
                        </time>
                      )}
                    </div>

                    <div className="mt-0.5 flex items-center justify-between gap-2">
                      <span
                        className={`truncate text-xs ${
                          unreadCount > 0 ? 'text-foreground font-medium' : 'text-muted-foreground'
                        }`}
                      >
                        {latest
                          ? `${displayUser(latest.sender)}: ${latest.content}`
                          : text.noMessages}
                      </span>
                      {unreadCount > 0 && (
                        <Badge
                          variant="destructive"
                          className="h-5 min-w-5 shrink-0 px-1.5 text-[10px] tabular-nums"
                        >
                          {unreadCount > 99 ? '99+' : unreadCount}
                        </Badge>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
            {hasMoreConversations && <div className="-mt-1 h-1" data-chat-list-sentinel />}
            {fetchingMoreConversations && (
              <LoaderCircle className="text-muted-foreground mx-auto my-2 size-4 animate-spin" />
            )}
            {conversationsQuery.isError && !conversations.length && (
              <div className="p-3">
                <ErrorState
                  retryLabel={t.home.retry}
                  onRetry={() => void conversationsQuery.refetch()}
                  title={
                    conversationsQuery.error instanceof Error
                      ? conversationsQuery.error.message
                      : text.actionError
                  }
                />
              </div>
            )}
            {!conversations.length && !loadingConversations && !conversationsQuery.isError && (
              <EmptyState
                title={text.noConversations}
                icon={<MessageCircle className="size-5" />}
                action={
                  <Button
                    size="sm"
                    type="button"
                    variant="outline"
                    onClick={() => openDialog('find-conversations')}
                  >
                    <Search className="size-3.5" />
                    {text.findConversations}
                  </Button>
                }
              />
            )}
          </div>
        </aside>

        <div
          tabIndex={0}
          role="separator"
          aria-orientation="vertical"
          aria-label={text.resizeList}
          aria-valuenow={chatListWidth}
          onDoubleClick={resetChatListWidth}
          aria-valuemax={CHAT_LIST_MAX_WIDTH}
          aria-valuemin={CHAT_LIST_MIN_WIDTH}
          onKeyDown={handleSplitResizeKeyDown}
          onPointerDown={handleSplitResizeStart}
          className={`group focus-visible:bg-primary relative hidden w-px shrink-0 cursor-col-resize touch-none transition-colors outline-none select-none after:absolute after:inset-y-0 after:-right-1.5 after:-left-1.5 after:z-10 after:content-[''] lg:block ${
            isResizingSplit ? 'bg-primary' : 'bg-border hover:bg-primary/60'
          }`}
        >
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute top-1/2 left-1/2 z-20 h-8 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full transition-opacity ${
              isResizingSplit
                ? 'bg-primary opacity-100'
                : 'bg-muted-foreground/40 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100'
            }`}
          />
        </div>

        <div
          className={`min-h-0 min-w-0 flex-1 flex-col lg:flex lg:h-full ${
            showConversationPane ? 'flex' : 'hidden'
          }`}
        >
          {activeConversation ? (
            <>
              <header className="bg-surface/40 flex h-15 shrink-0 items-center justify-between gap-2 border-b px-3 sm:px-4">
                <div className="flex min-w-0 items-center gap-2">
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    className="shrink-0 lg:hidden"
                    title={text.backToConversations}
                    aria-label={text.backToConversations}
                    onClick={() => setSelectedConversation(null)}
                  >
                    <ArrowLeft className="size-4" />
                  </Button>
                  {activeConversation.type === 'GROUP' ? (
                    <div className="bg-primary/10 text-primary flex size-8 shrink-0 items-center justify-center rounded-full">
                      <Users className="size-4" />
                    </div>
                  ) : (
                    <Avatar className="size-8 shrink-0">
                      <AvatarImage
                        src={activePeer?.avatar || DEFAULT_AVATAR_URL}
                        alt={activePeer ? displayUser(activePeer) : ''}
                      />
                      <AvatarFallback>
                        {activePeer?.fullName?.[0] || activePeer?.username?.[0] || '?'}
                      </AvatarFallback>
                    </Avatar>
                  )}
                  <div className="min-w-0">
                    <h2 className="truncate text-sm font-semibold">
                      {activePeerHref ? (
                        <Link
                          prefetch={false}
                          href={activePeerHref}
                          className="underline-offset-4 hover:underline"
                        >
                          {conversationLabel(activeConversation)}
                        </Link>
                      ) : (
                        conversationLabel(activeConversation)
                      )}
                    </h2>
                    <p className="text-muted-foreground text-xs">
                      {activeConversation.type === 'GROUP' ? (
                        <button
                          type="button"
                          onClick={() => openDialog('members')}
                          className="hover:text-foreground underline-offset-4 hover:underline"
                        >
                          {activeConversation.members.length} {text.members}
                        </button>
                      ) : (
                        text.privateChat
                      )}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  {canManageGroups && activeConversation.type === 'GROUP' && (
                    <Popover
                      open={manageGroupOpen}
                      onOpenChange={(open) => {
                        if (open) setGroupTitleDraft(activeConversation.title ?? '');
                        setManageGroupOpen(open);
                      }}
                    >
                      <PopoverTrigger asChild>
                        <Button
                          size="sm"
                          type="button"
                          variant="outline"
                          aria-label={text.manageGroup}
                          className="h-8 gap-1.5 px-2.5 text-xs"
                        >
                          <Settings className="size-3.5" />
                          <span className="hidden sm:inline">{text.manageGroup}</span>
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent align="end" className="w-72 space-y-3 p-3.5">
                        <p className="text-xs font-semibold">{text.manageGroup}</p>
                        <form
                          className="flex gap-2"
                          onSubmit={(event) => {
                            void submitGroupTitle(event).then((saved) => {
                              if (saved) setManageGroupOpen(false);
                            });
                          }}
                        >
                          <Input
                            required
                            maxLength={100}
                            value={groupTitleDraft}
                            className="h-8 md:text-sm"
                            aria-label={text.groupName}
                            onChange={(event) => setGroupTitleDraft(event.target.value)}
                          />
                          <Button
                            type="submit"
                            size="icon-sm"
                            aria-label={text.groupName}
                            disabled={updateGroupMutation.isPending}
                          >
                            <Check className="size-4" />
                          </Button>
                        </form>
                        {(!activeConversation.createdById ||
                          activeConversation.createdById === currentUserId ||
                          isSystemAdmin) && (
                          <div className="border-t pt-2.5">
                            <Button
                              size="sm"
                              type="button"
                              className="w-full"
                              variant="destructive"
                              disabled={deleteGroupMutation.isPending}
                              onClick={() => {
                                setManageGroupOpen(false);
                                setDeleteGroupDialogOpen(true);
                              }}
                            >
                              {text.deleteGroup}
                            </Button>
                          </div>
                        )}
                      </PopoverContent>
                    </Popover>
                  )}
                  {canCall &&
                    activeConversation.type === 'DIRECT' &&
                    !callActive &&
                    !callConversationId && (
                      <Button
                        size="sm"
                        type="button"
                        className="h-8"
                        variant="outline"
                        disabled={!connected}
                        aria-label={text.videoCall}
                        onClick={() =>
                          void startCall(
                            activeConversation.id,
                            conversationLabel(activeConversation),
                          )
                        }
                      >
                        <Video className="size-3.5" />
                        <span className="hidden sm:inline">{text.videoCall}</span>
                      </Button>
                    )}
                </div>
              </header>

              <div
                ref={messagesRef}
                className="flex min-h-0 flex-1 flex-col overflow-y-auto px-3 py-4 sm:px-4"
              >
                <div className="h-1 shrink-0" data-chat-messages-sentinel />
                {fetchingMoreMessages && (
                  <LoaderCircle className="text-muted-foreground mx-auto mb-3 size-4 animate-spin" />
                )}

                {loadingMessages && !messages.length ? (
                  <div className="space-y-4 py-2">
                    <div className="flex items-end gap-2">
                      <Skeleton className="size-6 rounded-full" />
                      <Skeleton className="h-12 w-52 rounded-2xl" />
                    </div>
                    <div className="flex justify-end">
                      <Skeleton className="h-10 w-44 rounded-2xl" />
                    </div>
                    <div className="flex items-end gap-2">
                      <Skeleton className="size-6 rounded-full" />
                      <Skeleton className="h-16 w-64 rounded-2xl" />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1">
                    {messages.map((message, index) => {
                      const ownMessage = message.senderId === currentUserId;
                      const prevMessage = index > 0 ? messages[index - 1] : null;
                      const nextMessage = index < messages.length - 1 ? messages[index + 1] : null;

                      const currentDayKey = new Date(message.createdAt).toDateString();
                      const prevDayKey = prevMessage
                        ? new Date(prevMessage.createdAt).toDateString()
                        : null;
                      const showDateDivider = currentDayKey !== prevDayKey;

                      const isSameAsPrev =
                        !showDateDivider &&
                        prevMessage?.senderId === message.senderId &&
                        new Date(message.createdAt).getTime() -
                          new Date(prevMessage.createdAt).getTime() <
                          5 * 60 * 1000;

                      const isSameAsNext =
                        nextMessage &&
                        new Date(nextMessage.createdAt).toDateString() === currentDayKey &&
                        nextMessage.senderId === message.senderId &&
                        new Date(nextMessage.createdAt).getTime() -
                          new Date(message.createdAt).getTime() <
                          5 * 60 * 1000;

                      return (
                        <div key={message.id}>
                          {showDateDivider && (
                            <div className="my-4 flex items-center justify-center">
                              <span className="bg-muted text-muted-foreground rounded-full px-2.5 py-0.5 text-[11px] font-medium">
                                {formatMessageDateLabel(message.createdAt, locale, {
                                  today: t.shell.today,
                                  yesterday: t.shell.yesterday,
                                })}
                              </span>
                            </div>
                          )}

                          <div
                            className={`flex items-end ${
                              ownMessage ? 'justify-end' : 'justify-start'
                            } ${isSameAsPrev ? 'mt-0.5' : 'mt-3'}`}
                          >
                            {!ownMessage &&
                              (!isSameAsNext ? (
                                <Avatar className="mr-2 size-6 shrink-0">
                                  <AvatarImage
                                    alt={displayUser(message.sender)}
                                    src={message.sender.avatar || DEFAULT_AVATAR_URL}
                                  />
                                  <AvatarFallback className="text-[10px]">
                                    {message.sender.fullName?.[0] ||
                                      message.sender.username?.[0] ||
                                      '?'}
                                  </AvatarFallback>
                                </Avatar>
                              ) : (
                                <div aria-hidden="true" className="mr-2 w-6 shrink-0" />
                              ))}
                            <div
                              className={`max-w-[85%] px-3.5 py-2 text-sm sm:max-w-[75%] lg:max-w-[min(75%,42rem)] ${
                                ownMessage
                                  ? 'bg-primary text-primary-foreground rounded-2xl rounded-br-md'
                                  : 'bg-muted text-foreground rounded-2xl rounded-bl-md'
                              }`}
                            >
                              {!ownMessage &&
                                !isSameAsPrev &&
                                activeConversation.type === 'GROUP' && (
                                  <p className="text-muted-foreground mb-1 text-xs font-medium">
                                    {displayUser(message.sender)}
                                  </p>
                                )}
                              <p className="leading-relaxed break-words whitespace-pre-wrap">
                                {message.content}
                              </p>
                              {!isSameAsNext && (
                                <time className="mt-1 block text-right text-[10px] tabular-nums opacity-65">
                                  {new Date(message.createdAt).toLocaleTimeString(
                                    getIntlLocale(locale),
                                    {
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    },
                                  )}
                                </time>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {messagesQuery.isError && !messages.length && (
                  <div className="flex flex-1 items-center justify-center p-4">
                    <ErrorState
                      retryLabel={t.home.retry}
                      onRetry={() => void messagesQuery.refetch()}
                      title={
                        messagesQuery.error instanceof Error
                          ? messagesQuery.error.message
                          : text.actionError
                      }
                    />
                  </div>
                )}

                {!messages.length && !loadingMessages && !messagesQuery.isError && (
                  <div className="flex flex-1 items-center justify-center">
                    <EmptyState
                      title={text.noMessages}
                      icon={<MessageCircle className="size-5" />}
                    />
                  </div>
                )}
              </div>
              {canSendMessages && (
                <ChatMessageComposer
                  onSend={sendMessage}
                  sendLabel={text.send}
                  key={activeConversation.id}
                  placeholder={text.messagePlaceholder}
                  isPending={sendMessageMutation.isPending}
                />
              )}
            </>
          ) : deepLinkedConversationQuery.isLoading ? (
            <div className="flex flex-1 flex-col items-center justify-center p-6">
              <LoaderCircle className="text-muted-foreground size-6 animate-spin" />
            </div>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
              <EmptyState
                title={text.selectConversation}
                icon={<MessageCircle className="size-5" />}
              />
            </div>
          )}
        </div>
      </section>

      <ChatWorkspaceSheets
        groupTitle={groupTitle}
        membersRef={membersRef}
        activeDialog={activeDialog}
        onCloseDialog={closeDialog}
        currentUserId={currentUserId}
        onToggleMember={toggleMember}
        visibleMembers={visibleMembers}
        canManageGroups={canManageGroups}
        selectedMembers={selectedMembers}
        onGroupTitleChange={setGroupTitle}
        membersDialogTab={membersDialogTab}
        renderSearchInput={renderSearchInput}
        activeConversation={activeConversation}
        visibleMemberCount={visibleMemberCount}
        getConversationLabel={conversationLabel}
        onRemoveGroup={() => void removeGroup()}
        onSubmitGroup={() => void submitGroup()}
        renderContactPicker={renderContactPicker}
        deleteGroupDialogOpen={deleteGroupDialogOpen}
        onMembersDialogTabChange={setMembersDialogTab}
        isCreatingGroup={createGroupMutation.isPending}
        isDeletingGroup={deleteGroupMutation.isPending}
        isRemovingMember={removeMemberMutation.isPending}
        onClearSelectedMembers={() => setSelectedMembers([])}
        onManageMember={(member) => void manageMember(member)}
        onDeleteGroupDialogOpenChange={setDeleteGroupDialogOpen}
        renderConversationSearchResults={renderConversationSearchResults}
      />
    </div>
  );
}
