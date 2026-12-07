'use client';

import {
  X,
  Send,
  Check,
  Video,
  Users,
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
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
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
import { useChatCall } from '@/components/chat/chat-call-provider';
import { useChatSocket } from '@/components/chat/chat-socket-provider';
import type { ChatUser, ChatMessage, ChatConversation } from '@/types';
import { useChatUnreadStore } from '@/stores/chat-unread/chat-unread-provider';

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
  const queryKey = ['chat', 'messages', conversationId];

  if (!queryClient.getQueryData(queryKey)) return false;

  queryClient.setQueryData(
    queryKey,
    (
      current:
        | { pages: { items: ChatMessage[]; meta: unknown }[]; pageParams: number[] }
        | undefined,
    ) => {
      if (
        !current ||
        current.pages.length === 0 ||
        current.pages.some((page) => page.items.some((item) => item.id === message.id))
      ) {
        return current;
      }
      const [first, ...rest] = current.pages;
      return {
        ...current,
        pages: [{ ...first, items: [message, ...first.items] }, ...rest],
      };
    },
  );
  return true;
}

function ChatMessageComposer({
  isPending,
  sendLabel,
  placeholder,
  onSend,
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
        value={messageText}
        onChange={(event) => setMessageText(event.target.value)}
        placeholder={placeholder}
        maxLength={4000}
        aria-label={placeholder}
      />
      <Button
        type="submit"
        size="icon"
        aria-label={sendLabel}
        disabled={!messageText.trim() || isPending}
      >
        <Send />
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
  const { callActive, callConversationId, startCall } = useChatCall();

  const listRef = useRef<HTMLDivElement>(null);
  const membersRef = useRef<HTMLDivElement>(null);
  const contactsRef = useRef<HTMLDivElement>(null);
  const messagesRef = useRef<HTMLDivElement>(null);
  const markingReadIdsRef = useRef<Set<string>>(new Set());
  const scrolledConversationIdRef = useRef<string | null>(null);
  const prependScrollAnchorRef = useRef<{ scrollHeight: number; scrollTop: number } | null>(null);

  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [groupTitle, setGroupTitle] = useState('');
  const [activeDialog, setActiveDialog] = useState<
    'create-group' | 'find-conversations' | 'members' | null
  >(null);
  const [groupTitleDraft, setGroupTitleDraft] = useState('');
  const [submittedSearch, setSubmittedSearch] = useState('');
  const [visibleMemberCount, setVisibleMemberCount] = useState(PAGE_SIZE);
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);
  const [deleteGroupDialogOpen, setDeleteGroupDialogOpen] = useState(false);
  const [prevInitialId, setPrevInitialId] = useState(initialConversationId);
  const [selection, setSelection] = useState<{
    hasUserSelection: boolean;
    conversation: ChatConversation | null;
  }>({
    conversation: null,
    hasUserSelection: false,
  });
  const [hasSubmittedContactSearch, setHasSubmittedContactSearch] = useState(false);

  if (prevInitialId !== initialConversationId) {
    setPrevInitialId(initialConversationId);
    if (selection.hasUserSelection) {
      setSelection((current) => ({
        conversation:
          current.conversation?.id === initialConversationId ? current.conversation : null,
        hasUserSelection: false,
      }));
    }
  }

  const syncConversationUrl = useCallback(
    (conversationId: string | null) => {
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
    (conversation: ChatConversation | null) => {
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
    getNextPageParam: (lastPage) =>
      lastPage.meta.hasNextPage ? lastPage.meta.page + 1 : undefined,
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
    getNextPageParam: (lastPage) =>
      lastPage.meta.hasNextPage ? lastPage.meta.page + 1 : undefined,
  });
  const groupConversationsQuery = useInfiniteQuery({
    initialPageParam: 1,
    queryKey: ['chat', 'conversations', 'search', 'GROUP', submittedSearch],
    enabled: hasSubmittedContactSearch && activeDialog === 'find-conversations',
    queryFn: ({ pageParam }) =>
      listConversations({
        page: pageParam,
        limit: PAGE_SIZE,
        type: 'GROUP',
        ...(submittedSearch && { search: submittedSearch }),
      }),
    getNextPageParam: (lastPage) =>
      lastPage.meta.hasNextPage ? lastPage.meta.page + 1 : undefined,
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
    queryFn: ({ pageParam }) =>
      listChatMessages({
        conversationId: activeConversationId!,
        page: pageParam,
        limit: PAGE_SIZE,
      }),
    queryKey: ['chat', 'messages', activeConversationId],
    getNextPageParam: (lastPage) =>
      lastPage.meta.hasNextPage ? lastPage.meta.page + 1 : undefined,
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
    hasSubmittedContactSearch,
    hasMoreContacts,
    fetchingMoreContacts,
    fetchMoreContacts,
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
      const { scrollHeight, scrollTop } = prependScrollAnchorRef.current;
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
          conversationId: targetConversationId,
          content,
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
  };

  const openDialog = (dialog: NonNullable<typeof activeDialog>) => {
    setSearch('');
    setSubmittedSearch('');
    setHasSubmittedContactSearch(false);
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
            conversationId: activeConversation.id,
            memberId: contact.id,
          }),
          null)
        : await addMembersMutation.mutateAsync({
            conversationId: activeConversation.id,
            memberIds: [contact.id],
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
        conversationId: activeConversation.id,
        title: groupTitleDraft.trim(),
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
          scrollHeight: element.scrollHeight,
          scrollTop: element.scrollTop,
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
    setSelectedMemberIds((current) =>
      current.includes(userId) ? current.filter((id) => id !== userId) : [...current, userId],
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
  }, [activeConversation?.members.length, activeDialog, visibleMemberCount, activeConversation]);

  const renderContactPicker = (mode: 'group' | 'add') => {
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
                      onClick={() => toggleMember(contact.id)}
                      aria-pressed={isSelected}
                      className="flex min-w-0 flex-1 items-center gap-2 py-2 text-left text-sm"
                    >
                      <span className="border-input flex size-4 shrink-0 items-center justify-center rounded border">
                        {isSelected && <Check className="size-3" />}
                      </span>
                      <Avatar className="ml-1 size-6 shrink-0">
                        <AvatarImage
                          src={contact.avatar || '/images/default-avatar.png'}
                          alt={displayUser(contact)}
                        />
                        <AvatarFallback>
                          {contact.fullName?.[0] || contact.username?.[0] || '?'}
                        </AvatarFallback>
                      </Avatar>
                      <span className="truncate">{displayUser(contact)}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void manageMember(contact)}
                      className="flex min-w-0 flex-1 items-center gap-2 py-2 text-left text-sm"
                    >
                      <Avatar className="mr-1 size-6 shrink-0">
                        <AvatarImage
                          src={contact.avatar || '/images/default-avatar.png'}
                          alt={displayUser(contact)}
                        />
                        <AvatarFallback>
                          {contact.fullName?.[0] || contact.username?.[0] || '?'}
                        </AvatarFallback>
                      </Avatar>
                      <span className="truncate">{displayUser(contact)}</span>
                      <UserPlus className="text-muted-foreground ml-auto size-4 shrink-0" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
        {hasMoreContacts && <div data-chat-list-sentinel className="-mt-1 h-1" />}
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
    const isLoadingResults =
      (groupConversationsQuery.isLoading && !searchedGroups.length) ||
      (canSendMessages && contactsQuery.isLoading && !contacts.length);
    const hasResults = searchedGroups.length > 0 || (canSendMessages && contacts.length > 0);

    return (
      <div ref={contactsRef} className="h-fit max-h-64 overflow-y-auto rounded-md border">
        {searchedGroups.length > 0 && (
          <div>
            <p className="text-muted-foreground bg-muted/40 border-b px-3 py-1.5 text-xs font-medium">
              {text.groups}
            </p>
            <div>
              {searchedGroups.map((group) => (
                <div
                  key={group.id}
                  className="hover:bg-muted/50 flex items-center gap-1 border-b px-2 last:border-b-0"
                >
                  <button
                    type="button"
                    onClick={() => {
                      void selectConversation(group);
                      closeDialog();
                      setNotice('');
                    }}
                    className="flex min-w-0 flex-1 items-center gap-2 py-2 text-left text-sm"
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
            {groupConversationsQuery.hasNextPage && (
              <button
                type="button"
                disabled={groupConversationsQuery.isFetchingNextPage}
                onClick={() => void groupConversationsQuery.fetchNextPage()}
                className="text-muted-foreground hover:bg-muted/50 flex w-full items-center justify-center border-t py-2 text-xs"
              >
                {groupConversationsQuery.isFetchingNextPage ? (
                  <LoaderCircle className="size-4 animate-spin" />
                ) : (
                  text.loading
                )}
              </button>
            )}
          </div>
        )}

        {canSendMessages && contacts.length > 0 && (
          <div>
            <p className="text-muted-foreground bg-muted/40 border-y px-3 py-1.5 text-xs font-medium first:border-t-0">
              {text.people}
            </p>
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
                      src={contact.avatar || '/images/default-avatar.png'}
                      alt={displayUser(contact)}
                    />
                    <AvatarFallback>
                      {contact.fullName?.[0] || contact.username?.[0] || '?'}
                    </AvatarFallback>
                  </Avatar>
                  <span className="truncate">{displayUser(contact)}</span>
                  <MessageCircle className="text-muted-foreground ml-auto size-4 shrink-0" />
                </button>
              </div>
            ))}
          </div>
        )}

        {canSendMessages && (
          <>
            {hasMoreContacts && <div data-chat-list-sentinel className="-mt-1 h-1" />}
            {fetchingMoreContacts && (
              <LoaderCircle className="text-muted-foreground mx-auto my-2 size-4 animate-spin" />
            )}
          </>
        )}
        {isLoadingResults && <p className="text-muted-foreground p-3 text-sm">{text.loading}</p>}
        {!hasResults && !isLoadingResults && (
          <p className="text-muted-foreground p-3 text-sm">{text.noConversationsFound}</p>
        )}
      </div>
    );
  };

  const renderSearchInput = (placeholder: string) => (
    <form className="flex items-center gap-2" onSubmit={submitContactSearch}>
      <Input
        value={search}
        aria-label={placeholder}
        placeholder={placeholder}
        onChange={(event) => setSearch(event.target.value)}
        className="h-9"
      />
    </form>
  );

  return (
    <main className="flex min-h-[calc(100dvh-8rem)] flex-col gap-4">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">{text.title}</h1>
          <p className="text-muted-foreground text-sm">{text.description}</p>
        </div>
        {connected ? null : (
          <span className="text-muted-foreground flex items-center gap-2 text-sm" role="status">
            <span className="size-2 rounded-full bg-amber-500" />
            {connectionFailed ? text.connectionFailed : text.reconnecting}
          </span>
        )}
      </header>

      {notice && (
        <div className="bg-destructive/10 text-destructive flex items-center justify-between rounded-md px-3 py-2 text-sm">
          {notice}
          <button type="button" aria-label={text.dismiss} onClick={() => setNotice('')}>
            <X className="size-4" />
          </button>
        </div>
      )}

      <section
        className={`flex flex-col overflow-hidden rounded-xl border md:grid md:h-[calc(100dvh-12rem)] md:max-h-none md:min-h-[34rem] md:grid-cols-[19rem_minmax(0,1fr)] ${
          activeConversation ? 'h-[calc(100dvh-12rem)] min-h-[34rem]' : 'max-h-[calc(100dvh-12rem)]'
        }`}
      >
        <aside
          className={`min-h-0 flex-1 flex-col md:flex md:h-full md:border-r ${
            activeConversation ? 'hidden' : 'flex'
          }`}
        >
          <div className="flex h-[65px] shrink-0 items-center justify-between gap-2 border-b px-3">
            <h2 className="truncate font-semibold">{text.conversations}</h2>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" size="icon" variant="ghost" aria-label={text.moreActions}>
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
                  type="button"
                  key={conversation.id}
                  title={label}
                  aria-label={label}
                  onClick={() => {
                    selectConversation(conversation);
                    setNotice('');
                  }}
                  className={`hover:bg-muted/70 flex w-full flex-row items-center justify-start border-b px-3 py-3 text-left last:border-b-0 md:last:border-b ${
                    activeConversation?.id === conversation.id ? 'bg-muted' : ''
                  }`}
                >
                  {conversation.type === 'GROUP' ? (
                    <div className="bg-muted mr-2 flex size-6 shrink-0 items-center justify-center rounded-full">
                      <Users className="size-4" />
                    </div>
                  ) : (
                    <Avatar className="mr-4 size-6 shrink-0">
                      <AvatarImage
                        src={peer?.avatar || '/images/default-avatar.png'}
                        alt={peer ? displayUser(peer) : ''}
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
            {hasMoreConversations && <div data-chat-list-sentinel className="-mt-1 h-1" />}
            {fetchingMoreConversations && (
              <LoaderCircle className="text-muted-foreground mx-auto my-2 size-4 animate-spin" />
            )}
            {!conversations.length && !loadingConversations && (
              <p className="text-muted-foreground p-4 text-sm">{text.noConversations}</p>
            )}
          </div>
        </aside>

        <div
          className={`min-h-0 min-w-0 flex-1 flex-col md:flex md:h-full ${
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
                    className="shrink-0 md:hidden"
                    aria-label={text.backToConversations}
                    title={text.backToConversations}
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
                      <summary className="hover:bg-muted cursor-pointer list-none rounded-md border p-2 text-sm">
                        {text.manageGroup}
                      </summary>
                      <div className="bg-background absolute right-0 z-10 mt-2 w-72 rounded-lg border p-3 shadow-lg">
                        <form className="flex gap-2" onSubmit={submitGroupTitle}>
                          <Input
                            value={groupTitleDraft}
                            onChange={(event) => setGroupTitleDraft(event.target.value)}
                            aria-label={text.groupName}
                            maxLength={100}
                            required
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
                          type="button"
                          variant="destructive"
                          size="sm"
                          className="mt-3 w-full"
                          onClick={() => setDeleteGroupDialogOpen(true)}
                          disabled={deleteGroupMutation.isPending}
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
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={!connected}
                        onClick={() =>
                          void startCall(
                            activeConversation.id,
                            conversationLabel(activeConversation),
                          )
                        }
                      >
                        <Video />
                        {text.videoCall}
                      </Button>
                    )}
                </div>
              </header>

              <div ref={messagesRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
                <div data-chat-messages-sentinel className="h-1" />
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
                            src={message.sender.avatar || '/images/default-avatar.png'}
                            alt={displayUser(message.sender)}
                          />
                          <AvatarFallback>
                            {message.sender.fullName?.[0] || message.sender.username?.[0] || '?'}
                          </AvatarFallback>
                        </Avatar>
                      )}
                      <div
                        className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${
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
                  key={activeConversation.id}
                  sendLabel={text.send}
                  onSend={sendMessage}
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
            value={groupTitle}
            onChange={(event) => setGroupTitle(event.target.value)}
            placeholder={text.groupName}
            aria-label={text.groupName}
            maxLength={100}
          />
          {renderSearchInput(text.searchPeople)}
          {hasSubmittedContactSearch && renderContactPicker('group')}
          <DialogFooter>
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
        open={activeDialog === 'members' && activeConversation?.type === 'GROUP'}
        onOpenChange={(open) => !open && closeDialog()}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{text.groupMembers}</DialogTitle>
            <DialogDescription>
              {activeConversation ? conversationLabel(activeConversation) : text.members}
            </DialogDescription>
          </DialogHeader>
          {canManageGroups && (
            <>
              <p className="text-sm font-medium">{text.addMember}</p>
              {renderSearchInput(text.searchPeople)}
              {hasSubmittedContactSearch && renderContactPicker('add')}
            </>
          )}
          <div ref={membersRef} className="h-fit max-h-56 overflow-y-auto rounded-md border">
            <div>
              {visibleMembers.map((member) => (
                <div
                  key={member.userId}
                  className="hover:bg-muted/50 flex items-center gap-2 border-b px-3 py-2 last:border-b-0"
                >
                  <Avatar className="mr-1 size-6 shrink-0">
                    <AvatarImage
                      src={member.user.avatar || '/images/default-avatar.png'}
                      alt={displayUser(member.user)}
                    />
                    <AvatarFallback>
                      {member.user.fullName?.[0] || member.user.username?.[0] || '?'}
                    </AvatarFallback>
                  </Avatar>
                  <span className="min-w-0 flex-1 truncate text-sm">
                    {displayUser(member.user)}
                  </span>

                  {canManageGroups && (
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="ghost"
                      aria-label={text.removeMember}
                      title={text.removeMember}
                      disabled={member.userId === currentUserId || removeMemberMutation.isPending}
                      onClick={() => void manageMember(member.user)}
                    >
                      <X />
                    </Button>
                  )}
                </div>
              ))}
            </div>

            {activeConversation && visibleMemberCount < activeConversation.members.length && (
              <div data-member-list-sentinel className="-mt-1 h-1" />
            )}

            {!visibleMembers.length && (
              <p className="text-muted-foreground p-3 text-sm">{text.noPeople}</p>
            )}
          </div>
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
              onClick={(event) => {
                event.preventDefault();
                void removeGroup();
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteGroupMutation.isPending && <LoaderCircle className="animate-spin" />}
              {text.deleteGroup}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}
