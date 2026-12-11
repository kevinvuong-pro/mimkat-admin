'use client';

import {
  X,
  Send,
  Check,
  Users,
  Video,
  Search,
  Ellipsis,
  UserPlus,
  ArrowLeft,
  LoaderCircle,
  MessageCircle,
} from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { useMutation, useQueryClient, useInfiniteQuery } from '@tanstack/react-query';
import { useRef, useMemo, useState, useEffect, useCallback, type FormEvent } from 'react';

import {
  searchChatUsers,
  sendChatMessage,
  listChatMessages,
  listConversations,
  addConversationMembers,
  createGroupConversation,
  deleteGroupConversation,
  updateGroupConversation,
  createDirectConversation,
  removeConversationMember,
} from '@/services/chat';
import {
  Dialog,
  DialogTitle,
  DialogFooter,
  DialogHeader,
  DialogContent,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogTitle,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogContent,
  AlertDialogDescription,
} from '@/components/ui/alert-dialog';
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/providers/i18n-provider';
import { markConversationRead } from '@/services/chat';
import { prependChatMessageToCache } from '@/lib/chat/chat-cache';
import { useChatCall } from '@/components/chat/chat-call-provider';
import { useChatSocket } from '@/components/chat/chat-socket-provider';
import type { ChatUser, ChatMessage, ChatConversation } from '@/types';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { useChatUnreadStore } from '@/stores/chat-unread/chat-unread-provider';
import { Tabs, TabsList, TabsContent, TabsTrigger } from '@/components/ui/tabs';
import { toggleListItem, getNextPageParam, DEFAULT_AVATAR_URL } from '@/lib/utils';

const PAGE_SIZE = 20;

interface ChatWorkspaceProps {
  canCall: boolean;
  currentUserId: string;
  canManageGroups: boolean;
  canSendMessages: boolean;
  initialConversationId?: string;
}

const displayUser = (user: ChatUser) => user.fullName || user.username || user.id;

function addMessage(
  queryClient: ReturnType<typeof useQueryClient>,
  conversationId: string,
  message: ChatMessage,
): boolean {
  if (!queryClient.getQueryData(['chat', 'messages', conversationId])) return false;
  prependChatMessageToCache(queryClient, conversationId, message);

  return true;
}

function ChatMessageComposer({
  onSend,
  isPending,
  sendLabel,
  placeholder,
}: {
  sendLabel: string;
  isPending: boolean;
  placeholder: string;
  onSend: (content: string) => Promise<boolean>;
}) {
  const [messageText, setMessageText] = useState('');

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const content = messageText.trim();
    if (!content) return;
    const sent = await onSend(content);
    if (sent) setMessageText('');
  };

  return (
    <form onSubmit={handleSubmit} className="flex shrink-0 items-end gap-2 border-t p-3">
      <Input
        maxLength={4000}
        value={messageText}
        aria-label={placeholder}
        placeholder={placeholder}
        onChange={(event) => setMessageText(event.target.value)}
      />
      <Button
        size="icon"
        type="submit"
        aria-label={sendLabel}
        disabled={!messageText.trim() || isPending}
      >
        {isPending ? <LoaderCircle className="size-4 animate-spin" /> : <Send />}
      </Button>
    </form>
  );
}

export function ChatWorkspace({
  canCall,
  currentUserId,
  canManageGroups,
  canSendMessages,
  initialConversationId,
}: ChatWorkspaceProps) {
  const { t } = useI18n();

  const router = useRouter();

  const pathname = usePathname();

  const queryClient = useQueryClient();

  const searchParams = useSearchParams();

  const { socket, connected, connectionFailed } = useChatSocket();

  const { startCall, callActive, callConversationId } = useChatCall();

  const listRef = useRef<HTMLDivElement>(null);
  const membersRef = useRef<HTMLDivElement>(null);
  const contactsRef = useRef<HTMLDivElement>(null);
  const messagesRef = useRef<HTMLDivElement>(null);
  const groupSearchRef = useRef<HTMLDivElement>(null);
  const markingReadIdsRef = useRef<Set<string>>(new Set());
  const scrolledConversationIdRef = useRef<null | string>(null);
  const prependScrollAnchorRef = useRef<null | { scrollTop: number; scrollHeight: number }>(null);

  const [notice, setNotice] = useState('');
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
  const [visibleMemberCount, setVisibleMemberCount] = useState(PAGE_SIZE);
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);
  const [deleteGroupDialogOpen, setDeleteGroupDialogOpen] = useState(false);
  const [prevInitialId, setPrevInitialId] = useState(initialConversationId);
  const [hasSubmittedContactSearch, setHasSubmittedContactSearch] = useState(false);
  const [membersDialogTab, setMembersDialogTab] = useState<'add' | 'members'>('members');
  const [searchResultsTab, setSearchResultsTab] = useState<'groups' | 'people'>('people');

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
      hasSubmittedContactSearch &&
      ((activeDialog === 'create-group' && canManageGroups) ||
        (activeDialog === 'find-conversations' && canSendMessages) ||
        (activeDialog === 'members' && canManageGroups)),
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
    queryKey: ['chat', 'conversations', 'search', 'GROUP', submittedSearch],
    enabled: hasSubmittedContactSearch && activeDialog === 'find-conversations',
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
  const activeConversation =
    conversations.find((conversation) => conversation.id === targetConversationId) ??
    fallbackConversation;
  const activeConversationId = activeConversation?.id ?? targetConversationId;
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
    hasSubmittedContactSearch,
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
    hasSubmittedContactSearch,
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
    element.scrollTop = element.scrollHeight;
  }, [activeConversation?.id, firstMessageId, lastMessageId]);
  const openDirect = async (target: ChatUser) => {
    if (!canSendMessages) return;
    try {
      const conversation = await createDirectMutation.mutateAsync({ targetUserId: target.id });
      selectConversation(conversation);
      void queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] });
      closeDialog();
      setNotice('');
    } catch {
      setNotice(text.actionError);
    }
  };

  const submitGroup = async () => {
    if (!groupTitle.trim()) return;
    try {
      const conversation = await createGroupMutation.mutateAsync({
        title: groupTitle.trim(),
        memberIds: selectedMemberIds,
      });
      selectConversation(conversation);
      closeDialog();
      void queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] });
      setNotice('');
    } catch {
      setNotice(text.actionError);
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
        if (!addMessage(queryClient, targetConversationId, message)) {
          void queryClient.invalidateQueries({
            queryKey: ['chat', 'messages', targetConversationId],
          });
        }
        setNotice('');
        return true;
      } catch {
        setNotice(text.actionError);
        return false;
      }
    },
    [activeConversation, canSendMessages, queryClient, sendMessageMutation, text.actionError],
  );

  const submitContactSearch = (event: FormEvent) => {
    event.preventDefault();
    setSubmittedSearch(search.trim());
    setHasSubmittedContactSearch(true);
  };

  const closeDialog = () => {
    setActiveDialog(null);
    setSearch('');
    setSubmittedSearch('');
    setHasSubmittedContactSearch(false);
    setSelectedMemberIds([]);
    setGroupTitle('');
    setMembersDialogTab('members');
    setSearchResultsTab('people');
  };

  const openDialog = (dialog: NonNullable<typeof activeDialog>) => {
    setSearch('');
    setSubmittedSearch('');
    setHasSubmittedContactSearch(false);
    setMembersDialogTab('members');
    setSearchResultsTab('people');
    if (dialog === 'create-group') {
      setGroupTitle('');
      setSelectedMemberIds([]);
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
        setVisibleMemberCount((count) => Math.max(count, updated.members.length));
      } else {
        setSelectedConversation({
          ...activeConversation,
          members: activeConversation.members.filter((member) => member.userId !== contact.id),
        });
      }
      void queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] });
    } catch {
      setNotice(text.actionError);
    }
  };

  const submitGroupTitle = async (event: FormEvent) => {
    event.preventDefault();
    if (!activeConversation || !groupTitleDraft.trim()) return;
    try {
      const updated = await updateGroupMutation.mutateAsync({
        title: groupTitleDraft.trim(),
        conversationId: activeConversation.id,
      });
      setSelectedConversation(updated);
      void queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] });
      setNotice('');
      toast.success(text.groupRenamed);
    } catch {
      setNotice(text.actionError);
    }
  };

  const removeGroup = async () => {
    if (!activeConversation) return;
    try {
      await deleteGroupMutation.mutateAsync({ conversationId: activeConversation.id });
      setDeleteGroupDialogOpen(false);
      setSelectedConversation(null);
      void queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] });
      setNotice('');
      toast.success(text.groupDeleted);
    } catch {
      setNotice(text.actionError);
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

  const toggleMember = (userId: string) =>
    setSelectedMemberIds((current) => toggleListItem(current, userId));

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
      <div ref={contactsRef} className="h-fit max-h-56 overflow-y-auto rounded-md border">
        {visibleContacts.length > 0 && (
          <div>
            {visibleContacts.map((contact) => {
              const isSelected = selectedMemberIds.includes(contact.id);
              return (
                <div
                  key={contact.id}
                  className="hover:bg-muted/50 flex items-center gap-1 border-b px-2 last:border-b-0"
                >
                  {mode === 'group' ? (
                    <button
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => toggleMember(contact.id)}
                      className="flex min-w-0 flex-1 items-center gap-2 py-2 text-left text-sm"
                    >
                      <span className="border-input flex size-4 shrink-0 items-center justify-center rounded border">
                        {isSelected && <Check className="size-3" />}
                      </span>
                      <Avatar className="ml-1 size-6 shrink-0">
                        <AvatarImage
                          alt={displayUser(contact)}
                          src={contact.avatar || '/images/default-avatar.png'}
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
                          src={contact.avatar || '/images/default-avatar.png'}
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
      <div ref={groupSearchRef} className="h-fit max-h-64 overflow-y-auto rounded-md border">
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
                    setNotice('');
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
        onValueChange={(value) => setSearchResultsTab(value as 'groups' | 'people')}
      >
        <TabsList className="grid w-full grid-cols-2">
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

        <TabsContent value="people">
          <div ref={contactsRef} className="h-fit max-h-64 overflow-y-auto rounded-md border">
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
                          src={contact.avatar || '/images/default-avatar.png'}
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

        <TabsContent value="groups">{renderGroupsList()}</TabsContent>
      </Tabs>
    );
  };

  const renderSearchInput = (placeholder: string) => (
    <form onSubmit={submitContactSearch} className="flex items-center gap-2">
      <Input
        value={search}
        className="h-9"
        aria-label={placeholder}
        placeholder={placeholder}
        onChange={(event) => setSearch(event.target.value)}
      />
    </form>
  );

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{text.title}</h1>
          <p className="text-muted-foreground mt-1 text-sm">{text.description}</p>
        </div>
        {connected ? null : (
          <span role="status" className="text-muted-foreground flex items-center gap-2 text-sm">
            <span className="size-2 shrink-0 rounded-full bg-amber-500" />
            {connectionFailed ? text.connectionFailed : text.reconnecting}
          </span>
        )}
      </header>

      {notice && (
        <div className="bg-destructive/10 text-destructive flex items-center justify-between gap-2 rounded-md px-3 py-2 text-sm">
          <span className="min-w-0 break-words">{notice}</span>
          <button
            type="button"
            className="shrink-0"
            aria-label={text.dismiss}
            onClick={() => setNotice('')}
          >
            <X className="size-4" />
          </button>
        </div>
      )}

      <section
        className={`flex flex-col overflow-hidden rounded-xl border lg:grid lg:h-[calc(100dvh-12rem)] lg:max-h-none lg:min-h-[30rem] lg:grid-cols-[17rem_minmax(0,1fr)] xl:grid-cols-[19rem_minmax(0,1fr)] ${
          activeConversation
            ? 'h-[calc(100dvh-10.5rem)] min-h-[22rem] sm:h-[calc(100dvh-11.5rem)]'
            : 'max-h-[calc(100dvh-10.5rem)] sm:max-h-[calc(100dvh-11.5rem)]'
        }`}
      >
        <aside
          className={`min-h-0 flex-1 flex-col lg:flex lg:h-full lg:border-r ${
            activeConversation ? 'hidden' : 'flex'
          }`}
        >
          <div className="flex h-[65px] shrink-0 items-center justify-between gap-2 border-b px-3">
            <h2 className="truncate font-semibold">{text.conversations}</h2>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="icon" type="button" variant="ghost" aria-label={text.moreActions}>
                  <Ellipsis />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {canManageGroups && (
                  <DropdownMenuItem
                    onSelect={() => {
                      window.setTimeout(() => openDialog('create-group'), 0);
                    }}
                  >
                    <Users />
                    {text.createGroup}
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem
                  onSelect={() => {
                    window.setTimeout(() => openDialog('find-conversations'), 0);
                  }}
                >
                  <Search />
                  {text.findConversations}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto">
            {conversations.map((conversation) => {
              const latest = conversation.messages?.[0];
              const peer = conversation.members.find(
                (member) => member.userId !== currentUserId,
              )?.user;
              const label = conversationLabel(conversation);
              return (
                <button
                  title={label}
                  type="button"
                  aria-label={label}
                  key={conversation.id}
                  onClick={() => {
                    selectConversation(conversation);
                    setNotice('');
                  }}
                  className={`hover:bg-muted/70 flex w-full flex-row items-center justify-start border-b px-3 py-3 text-left last:border-b-0 lg:last:border-b ${
                    activeConversation?.id === conversation.id ? 'bg-muted' : ''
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

                  <div className="relative flex min-w-0 flex-1 flex-col justify-center pr-8">
                    <span className="truncate font-medium">{label}</span>

                    <span className="text-muted-foreground w-full truncate text-xs">
                      {latest
                        ? `${displayUser(latest.sender)}: ${latest.content}`
                        : text.noMessages}
                    </span>

                    {(() => {
                      const count = conversationUnreadMap.get(conversation.id) ?? 0;
                      return count > 0 ? (
                        <Badge
                          variant="destructive"
                          className="absolute top-1/2 right-0 -translate-y-1/2"
                        >
                          {count}
                        </Badge>
                      ) : null;
                    })()}
                  </div>
                </button>
              );
            })}
            {hasMoreConversations && <div className="-mt-1 h-1" data-chat-list-sentinel />}
            {fetchingMoreConversations && (
              <LoaderCircle className="text-muted-foreground mx-auto my-2 size-4 animate-spin" />
            )}
            {!conversations.length && !loadingConversations && (
              <div className="flex flex-col items-center justify-center gap-2 p-8 text-center">
                <MessageCircle className="text-muted-foreground/50 size-8" />
                <p className="text-muted-foreground text-sm">{text.noConversations}</p>
              </div>
            )}
          </div>
        </aside>

        <div
          className={`min-h-0 min-w-0 flex-1 flex-col lg:flex lg:h-full ${
            activeConversation ? 'flex' : 'hidden'
          }`}
        >
          {activeConversation ? (
            <>
              <header className="flex h-[65px] shrink-0 items-center justify-between gap-2 border-b px-3">
                <div className="flex min-w-0 items-center gap-1">
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    className="shrink-0 lg:hidden"
                    title={text.backToConversations}
                    aria-label={text.backToConversations}
                    onClick={() => setSelectedConversation(null)}
                  >
                    <ArrowLeft />
                  </Button>
                  <div className="min-w-0">
                    <h2 className="truncate font-semibold">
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
                <div className="flex shrink-0 items-center gap-2">
                  {canManageGroups && activeConversation.type === 'GROUP' && (
                    <details
                      className="relative"
                      onToggle={(event) => {
                        if (event.currentTarget.open) {
                          setGroupTitleDraft(activeConversation.title ?? '');
                        }
                      }}
                    >
                      <summary className="hover:bg-muted inline-flex h-8 cursor-pointer list-none items-center rounded-md border px-2.5 text-xs font-medium sm:text-sm">
                        {text.manageGroup}
                      </summary>
                      <div className="bg-background absolute right-0 z-10 mt-2 w-[min(18rem,calc(100vw-3rem))] rounded-lg border p-3 shadow-lg">
                        <form className="flex gap-2" onSubmit={submitGroupTitle}>
                          <Input
                            required
                            maxLength={100}
                            value={groupTitleDraft}
                            aria-label={text.groupName}
                            onChange={(event) => setGroupTitleDraft(event.target.value)}
                          />
                          <Button
                            size="icon"
                            type="submit"
                            disabled={updateGroupMutation.isPending}
                          >
                            <Check />
                          </Button>
                        </form>
                        <Button
                          size="sm"
                          type="button"
                          variant="destructive"
                          className="mt-3 w-full"
                          disabled={deleteGroupMutation.isPending}
                          onClick={() => setDeleteGroupDialogOpen(true)}
                        >
                          {text.deleteGroup}
                        </Button>
                      </div>
                    </details>
                  )}
                  {canCall &&
                    activeConversation.type === 'DIRECT' &&
                    !callActive &&
                    !callConversationId && (
                      <Button
                        size="sm"
                        type="button"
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
                        <Video />
                        <span className="hidden sm:inline">{text.videoCall}</span>
                      </Button>
                    )}
                </div>
              </header>

              <div ref={messagesRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
                <div className="h-1" data-chat-messages-sentinel />
                {fetchingMoreMessages && (
                  <LoaderCircle className="text-muted-foreground mx-auto size-4 animate-spin" />
                )}
                {messages.map((message) => {
                  const ownMessage = message.senderId === currentUserId;
                  return (
                    <div
                      key={message.id}
                      className={`flex items-end ${ownMessage ? 'justify-end' : 'justify-start'}`}
                    >
                      {!ownMessage && (
                        <Avatar className="mr-1 size-5 shrink-0">
                          <AvatarImage
                            alt={displayUser(message.sender)}
                            src={message.sender.avatar || '/images/default-avatar.png'}
                          />
                          <AvatarFallback>
                            {message.sender.fullName?.[0] || message.sender.username?.[0] || '?'}
                          </AvatarFallback>
                        </Avatar>
                      )}
                      <div
                        className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm sm:max-w-[75%] lg:max-w-[min(75%,42rem)] ${
                          ownMessage ? 'bg-primary text-primary-foreground' : 'bg-muted'
                        }`}
                      >
                        {!ownMessage && (
                          <p className="mb-1 text-xs font-medium opacity-70">
                            {displayUser(message.sender)}
                          </p>
                        )}
                        <p className="break-words whitespace-pre-wrap">{message.content}</p>
                        <time className="mt-1 block text-right text-[10px] opacity-60">
                          {new Date(message.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </time>
                      </div>
                    </div>
                  );
                })}
                {!messages.length && !loadingMessages && (
                  <p className="text-muted-foreground py-8 text-center text-sm">
                    {text.noMessages}
                  </p>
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
          ) : (
            <div className="text-muted-foreground flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
              <MessageCircle className="size-10 opacity-50" />
              <p>{text.selectConversation}</p>
            </div>
          )}
        </div>
      </section>

      <Dialog
        open={activeDialog === 'create-group'}
        onOpenChange={(open) => !open && closeDialog()}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{text.createGroup}</DialogTitle>
            <DialogDescription>{text.createGroupDescription}</DialogDescription>
          </DialogHeader>
          <Input
            maxLength={100}
            value={groupTitle}
            aria-label={text.groupName}
            placeholder={text.groupName}
            onChange={(event) => setGroupTitle(event.target.value)}
          />
          {renderSearchInput(text.searchPeople)}
          {hasSubmittedContactSearch && renderContactPicker('group')}
          <DialogFooter className="flex-row justify-end">
            <Button type="button" variant="outline" onClick={closeDialog}>
              {text.cancel}
            </Button>
            <Button
              type="button"
              onClick={() => void submitGroup()}
              disabled={!groupTitle.trim() || createGroupMutation.isPending}
            >
              {createGroupMutation.isPending && <LoaderCircle className="animate-spin" />}
              {text.createGroup}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={activeDialog === 'find-conversations'}
        onOpenChange={(open) => !open && closeDialog()}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{text.findConversations}</DialogTitle>
            <DialogDescription>{text.searchConversations}</DialogDescription>
          </DialogHeader>
          {renderSearchInput(text.searchConversations)}
          {hasSubmittedContactSearch && renderConversationSearchResults()}
        </DialogContent>
      </Dialog>

      <Dialog
        onOpenChange={(open) => !open && closeDialog()}
        open={activeDialog === 'members' && activeConversation?.type === 'GROUP'}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {activeConversation ? conversationLabel(activeConversation) : text.members}
            </DialogTitle>
            <DialogDescription>{`${activeConversation?.members.length ?? 0} ${text.members}`}</DialogDescription>
          </DialogHeader>
          {(() => {
            const renderMembersList = () => (
              <div ref={membersRef} className="h-fit max-h-72 overflow-y-auto rounded-md border">
                <div>
                  {visibleMembers.map((member) => {
                    const isSelf = member.userId === currentUserId;
                    return (
                      <div
                        key={member.userId}
                        className="hover:bg-muted/50 flex items-center gap-2.5 border-b px-3 py-2 last:border-b-0"
                      >
                        <Avatar className="size-7 shrink-0">
                          <AvatarImage
                            alt={displayUser(member.user)}
                            src={member.user.avatar || '/images/default-avatar.png'}
                          />
                          <AvatarFallback>
                            {member.user.fullName?.[0] || member.user.username?.[0] || '?'}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-sm font-medium">
                              {displayUser(member.user)}
                            </span>
                            {isSelf && (
                              <Badge
                                variant="secondary"
                                className="h-4 shrink-0 px-1.5 text-[10px]"
                              >
                                {text.you}
                              </Badge>
                            )}
                          </div>
                          {member.user.fullName && member.user.username && (
                            <p className="text-muted-foreground truncate text-xs">
                              @{member.user.username}
                            </p>
                          )}
                        </div>

                        {canManageGroups && !isSelf && (
                          <Button
                            type="button"
                            size="icon-sm"
                            variant="ghost"
                            title={text.removeMember}
                            aria-label={text.removeMember}
                            disabled={removeMemberMutation.isPending}
                            onClick={() => void manageMember(member.user)}
                            className="text-muted-foreground hover:text-destructive shrink-0"
                          >
                            <X />
                          </Button>
                        )}
                      </div>
                    );
                  })}
                </div>

                {activeConversation && visibleMemberCount < activeConversation.members.length && (
                  <div className="-mt-1 h-1" data-member-list-sentinel />
                )}

                {!visibleMembers.length && (
                  <p className="text-muted-foreground p-3 text-sm">{text.noPeople}</p>
                )}
              </div>
            );

            if (!canManageGroups) return renderMembersList();

            return (
              <Tabs
                value={membersDialogTab}
                onValueChange={(value) => setMembersDialogTab(value as 'add' | 'members')}
              >
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="members">
                    <Users />
                    <span>{text.groupMembers}</span>
                  </TabsTrigger>
                  <TabsTrigger value="add">
                    <UserPlus />
                    <span>{text.addMember}</span>
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="members">{renderMembersList()}</TabsContent>

                <TabsContent value="add" className="space-y-3">
                  {renderSearchInput(text.searchPeople)}
                  {hasSubmittedContactSearch && renderContactPicker('add')}
                </TabsContent>
              </Tabs>
            );
          })()}
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteGroupDialogOpen} onOpenChange={setDeleteGroupDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-destructive">{text.deleteGroup}</AlertDialogTitle>
            <AlertDialogDescription>{text.confirmDeleteGroup}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteGroupMutation.isPending}>
              {text.cancel}
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={deleteGroupMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(event) => {
                event.preventDefault();
                void removeGroup();
              }}
            >
              {deleteGroupMutation.isPending && <LoaderCircle className="animate-spin" />}
              {text.deleteGroup}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
