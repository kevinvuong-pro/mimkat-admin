'use client';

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
  Sheet,
  SheetTitle,
  SheetFooter,
  SheetHeader,
  SheetContent,
  SheetDescription,
} from '@/components/ui/sheet';
import {
  displayUser,
  CHAT_PAGE_SIZE,
  addMessageToCache,
  formatConversationTime,
  formatMessageDateLabel,
} from '@/components/chat/chat-utils';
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
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useI18n } from '@/providers/i18n-provider';
import { markConversationRead } from '@/services/chat';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState } from '@/components/ui/state-display';
import { useChatCall } from '@/components/chat/chat-call-provider';
import { getNextPageParam, DEFAULT_AVATAR_URL } from '@/lib/utils';
import { useChatSocket } from '@/components/chat/chat-socket-provider';
import type { ChatUser, ChatMessage, ChatConversation } from '@/types';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { ChatMessageComposer } from '@/components/chat/chat-message-composer';
import { useChatUnreadStore } from '@/stores/chat-unread/chat-unread-provider';
import { Tabs, TabsList, TabsContent, TabsTrigger } from '@/components/ui/tabs';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

const PAGE_SIZE = CHAT_PAGE_SIZE;

interface ChatWorkspaceProps {
  canCall: boolean;
  currentUserId: string;
  canManageGroups: boolean;
  canSendMessages: boolean;
  initialConversationId?: string;
}

export function ChatWorkspace({
  canCall,
  currentUserId,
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
  const [manageGroupOpen, setManageGroupOpen] = useState(false);
  const [selectedMembers, setSelectedMembers] = useState<ChatUser[]>([]);
  const [visibleMemberCount, setVisibleMemberCount] = useState(PAGE_SIZE);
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
        memberIds: selectedMembers.map((member) => member.id),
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
        if (!addMessageToCache(queryClient, targetConversationId, message)) {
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
    const trimmed = search.trim();
    if (!trimmed) return;
    setSubmittedSearch(trimmed);
    setHasSubmittedContactSearch(true);
  };

  const closeDialog = () => {
    setActiveDialog(null);
    setSearch('');
    setSubmittedSearch('');
    setHasSubmittedContactSearch(false);
    setSelectedMembers([]);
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

  const toggleMember = (contact: ChatUser) =>
    setSelectedMembers((current) =>
      current.some((member) => member.id === contact.id)
        ? current.filter((member) => member.id !== contact.id)
        : [...current, contact],
    );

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
      {search && (
        <button
          type="button"
          aria-label={t.accessControl.clearSearch}
          className="text-muted-foreground hover:text-foreground absolute top-1/2 right-2 -translate-y-1/2 rounded-xs p-0.5"
          onClick={() => {
            setSearch('');
            setSubmittedSearch('');
            setHasSubmittedContactSearch(false);
          }}
        >
          <X className="size-3.5" />
        </button>
      )}
    </form>
  );

  return (
    <div data-viewport-fit="true" className="flex min-h-0 min-w-0 flex-1 flex-col gap-4">
      <div className={activeConversation ? 'hidden shrink-0 lg:block' : 'block shrink-0'}>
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

      {notice && (
        <div className="bg-destructive/10 text-destructive border-destructive/20 flex shrink-0 items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm">
          <span className="min-w-0 break-words">{notice}</span>
          <button
            type="button"
            aria-label={text.dismiss}
            onClick={() => setNotice('')}
            className="shrink-0 rounded-xs p-0.5 hover:opacity-75"
          >
            <X className="size-4" />
          </button>
        </div>
      )}

      <section className="bg-card flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border shadow-xs lg:grid lg:grid-cols-[18.5rem_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)] xl:grid-cols-[20.5rem_minmax(0,1fr)]">
        <aside
          className={`min-h-0 flex-1 flex-col lg:flex lg:h-full lg:border-r ${
            activeConversation ? 'hidden' : 'flex'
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
                    setNotice('');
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
            {!conversations.length && !loadingConversations && (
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
          className={`min-h-0 min-w-0 flex-1 flex-col lg:flex lg:h-full ${
            activeConversation ? 'flex' : 'hidden'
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
                            void submitGroupTitle(event).then(() => setManageGroupOpen(false));
                          }}
                        >
                          <Input
                            required
                            maxLength={100}
                            className="h-8 md:text-sm"
                            value={groupTitleDraft}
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
                                  {new Date(message.createdAt).toLocaleTimeString([], {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </time>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {!messages.length && !loadingMessages && (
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

      <Sheet
        open={activeDialog === 'create-group'}
        onOpenChange={(open) => {
          if (!open && !createGroupMutation.isPending) closeDialog();
        }}
      >
        <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
          <SheetHeader className="shrink-0 border-b px-4 py-4 pr-12 sm:px-6">
            <SheetTitle className="text-base">{text.createGroup}</SheetTitle>
            <SheetDescription className="text-xs sm:text-sm">
              {text.createGroupDescription}
            </SheetDescription>
          </SheetHeader>

          <div className="shrink-0 space-y-3 border-b px-4 py-3 sm:px-6">
            <Input
              maxLength={100}
              value={groupTitle}
              aria-label={text.groupName}
              placeholder={text.groupName}
              onChange={(event) => setGroupTitle(event.target.value)}
            />
            {selectedMembers.length > 0 && (
              <div className="bg-muted/30 space-y-2 rounded-lg border p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground text-xs font-medium tabular-nums">
                    {t.accessControl.selectedOnly.replace(
                      '{count}',
                      String(selectedMembers.length),
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedMembers([])}
                    className="text-muted-foreground hover:text-foreground text-xs transition-colors"
                  >
                    {t.accessControl.clearAll}
                  </button>
                </div>
                <div className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto">
                  {selectedMembers.map((member) => (
                    <span
                      key={member.id}
                      className="bg-background inline-flex max-w-full items-center gap-1.5 rounded-full border py-0.5 pr-1 pl-1 text-xs shadow-2xs"
                    >
                      <Avatar className="size-5 shrink-0">
                        <AvatarImage
                          alt={displayUser(member)}
                          src={member.avatar || DEFAULT_AVATAR_URL}
                        />
                        <AvatarFallback className="text-[10px]">
                          {member.fullName?.[0] || member.username?.[0] || '?'}
                        </AvatarFallback>
                      </Avatar>
                      <span className="max-w-32 truncate font-medium">{displayUser(member)}</span>
                      <button
                        type="button"
                        onClick={() => toggleMember(member)}
                        aria-label={`${text.removeMember} ${displayUser(member)}`}
                        className="text-muted-foreground hover:bg-muted hover:text-foreground flex size-4 shrink-0 items-center justify-center rounded-full transition-colors"
                      >
                        <X className="size-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}
            {renderSearchInput(text.searchPeople)}
          </div>

          <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-4 py-3 sm:px-6">
            {hasSubmittedContactSearch && renderContactPicker('group')}
          </div>

          <SheetFooter className="shrink-0 flex-row items-center justify-end gap-2 border-t px-4 py-3 sm:px-6">
            <Button
              type="button"
              variant="outline"
              onClick={closeDialog}
              disabled={createGroupMutation.isPending}
            >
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
          </SheetFooter>
        </SheetContent>
      </Sheet>

      <Sheet
        open={activeDialog === 'find-conversations'}
        onOpenChange={(open) => !open && closeDialog()}
      >
        <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
          <SheetHeader className="shrink-0 border-b px-4 py-4 pr-12 sm:px-6">
            <SheetTitle className="text-base">{text.findConversations}</SheetTitle>
            <SheetDescription className="text-xs sm:text-sm">
              {text.searchConversations}
            </SheetDescription>
          </SheetHeader>
          <div className="shrink-0 border-b px-4 py-3 sm:px-6">
            {renderSearchInput(text.searchConversations)}
          </div>
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-4 py-3 sm:px-6">
            {hasSubmittedContactSearch && renderConversationSearchResults()}
          </div>
        </SheetContent>
      </Sheet>

      <Sheet
        onOpenChange={(open) => !open && closeDialog()}
        open={activeDialog === 'members' && activeConversation?.type === 'GROUP'}
      >
        <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
          <SheetHeader className="shrink-0 border-b px-4 py-4 pr-12 sm:px-6">
            <SheetTitle className="truncate text-base">
              {activeConversation ? conversationLabel(activeConversation) : text.members}
            </SheetTitle>
            <SheetDescription className="text-xs sm:text-sm">
              {`${activeConversation?.members.length ?? 0} ${text.members}`}
            </SheetDescription>
          </SheetHeader>
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-4 py-4 sm:px-6">
            {(() => {
              const renderMembersList = () => (
                <div
                  ref={membersRef}
                  className="h-fit max-h-full overflow-y-auto rounded-md border"
                >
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
                  className="flex min-h-0 flex-1 flex-col gap-3"
                  onValueChange={(value) => setMembersDialogTab(value as 'add' | 'members')}
                >
                  <TabsList className="grid w-full shrink-0 grid-cols-2">
                    <TabsTrigger value="members">
                      <Users />
                      <span>{text.groupMembers}</span>
                    </TabsTrigger>
                    <TabsTrigger value="add">
                      <UserPlus />
                      <span>{text.addMember}</span>
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent
                    value="members"
                    className="mt-0 flex min-h-0 flex-1 flex-col overflow-hidden"
                  >
                    {renderMembersList()}
                  </TabsContent>

                  <TabsContent
                    value="add"
                    className="mt-0 flex min-h-0 flex-1 flex-col gap-3 overflow-hidden"
                  >
                    <div className="shrink-0">{renderSearchInput(text.searchPeople)}</div>
                    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                      {hasSubmittedContactSearch && renderContactPicker('add')}
                    </div>
                  </TabsContent>
                </Tabs>
              );
            })()}
          </div>
        </SheetContent>
      </Sheet>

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
