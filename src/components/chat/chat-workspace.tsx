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
  LoaderCircle,
  MessageCircle,
} from 'lucide-react';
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
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useI18n } from '@/context/i18n';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { markConversationRead } from '@/services/chat';
import { useChatSocket } from '@/hooks/use-chat-socket';
import { useChatCall } from '@/components/chat/chat-call-provider';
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

export function ChatWorkspace({
  canCall,
  currentUserId,
  canManageGroups,
  canSendMessages,
  initialConversationId,
}: ChatWorkspaceProps) {
  const { t } = useI18n();
  const { socket, connected, connectionFailed } = useChatSocket();
  const { callActive, callConversationId, startCall } = useChatCall();

  const queryClient = useQueryClient();
  const listRef = useRef<HTMLDivElement>(null);
  const membersRef = useRef<HTMLDivElement>(null);
  const contactsRef = useRef<HTMLDivElement>(null);
  const messagesRef = useRef<HTMLDivElement>(null);

  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [groupTitle, setGroupTitle] = useState('');
  const [messageText, setMessageText] = useState('');
  const [activeDialog, setActiveDialog] = useState<
    'create-group' | 'find-people' | 'members' | null
  >(null);
  const [groupTitleDraft, setGroupTitleDraft] = useState('');
  const [submittedSearch, setSubmittedSearch] = useState('');
  const [visibleMemberCount, setVisibleMemberCount] = useState(PAGE_SIZE);
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);
  const [hasSubmittedContactSearch, setHasSubmittedContactSearch] = useState(false);
  const [selectedConversation, setSelectedConversation] = useState<ChatConversation | null>(null);

  const text = t.chat;

  const conversationUnreadCounts = useChatUnreadStore((state) => state.conversationUnreadCounts);
  const markConversationReadStore = useChatUnreadStore((state) => state.markConversationRead);

  const conversationUnreadMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const entry of conversationUnreadCounts) {
      map.set(entry.conversationId, entry.unreadCount);
    }
    return map;
  }, [conversationUnreadCounts]);

  const markConversationReadHandler = useCallback(
    async (conversationId: string) => {
      await markConversationRead({ conversationId });
      markConversationReadStore(conversationId);
      void queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] });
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
        (activeDialog === 'find-people' && canSendMessages) ||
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
  const messagesQuery = useInfiniteQuery({
    initialPageParam: 1,
    enabled: Boolean(selectedConversation),
    queryFn: ({ pageParam }) =>
      listChatMessages({
        conversationId: selectedConversation!.id,
        page: pageParam,
        limit: PAGE_SIZE,
      }),
    queryKey: ['chat', 'messages', selectedConversation?.id, initialConversationId],
    getNextPageParam: (lastPage) =>
      lastPage.meta.hasNextPage ? lastPage.meta.page + 1 : undefined,
  });
  const conversations = conversationsQuery.data?.pages.flatMap((page) => page.items) ?? [];
  const contacts = contactsQuery.data?.pages.flatMap((page) => page.items) ?? [];
  const messages = useMemo(
    () => messagesQuery.data?.pages.flatMap((page) => page.items).reverse() ?? [],
    [messagesQuery.data],
  );
  const activeConversation =
    conversations.find(
      (conversation) => conversation.id === selectedConversation?.id || initialConversationId,
    ) ?? selectedConversation;
  const lastMessageId = messages.at(-1)?.id;
  const visibleMembers = activeConversation?.members.slice(0, visibleMemberCount) ?? [];
  const conversationLabel = (conversation: ChatConversation) => {
    if (conversation.type === 'GROUP') return conversation.title || text.group;
    const peer = conversation.members.find((member) => member.userId !== currentUserId)?.user;
    return peer ? displayUser(peer) : text.privateChat;
  };

  const sendMessageMutation = useMutation({ mutationFn: sendChatMessage });
  const addMembersMutation = useMutation({ mutationFn: addConversationMembers });
  const createGroupMutation = useMutation({ mutationFn: createGroupConversation });
  const updateGroupMutation = useMutation({ mutationFn: updateGroupConversation });
  const deleteGroupMutation = useMutation({ mutationFn: deleteGroupConversation });
  const createDirectMutation = useMutation({ mutationFn: createDirectConversation });
  const removeMemberMutation = useMutation({ mutationFn: removeConversationMember });
  const {
    isLoading: loadingConversations,
    hasNextPage: hasMoreConversations,
    fetchNextPage: fetchMoreConversations,
    isFetchingNextPage: fetchingMoreConversations,
  } = conversationsQuery;
  const {
    hasNextPage: hasMoreContacts,
    fetchNextPage: fetchMoreContacts,
    isFetchingNextPage: fetchingMoreContacts,
  } = contactsQuery;
  const {
    isLoading: loadingMessages,
    hasNextPage: hasMoreMessages,
    fetchNextPage: fetchMoreMessages,
    isFetchingNextPage: fetchingMoreMessages,
  } = messagesQuery;
  const selectConversation = async (conversation: ChatConversation) => {
    setSelectedConversation(conversation);
    setGroupTitleDraft(conversation.title ?? '');
    // Chỉ gọi 2 API đọc + tải lại danh sách khi cuộc hội thoại có tin nhắn chưa đọc
    const unreadCount = conversationUnreadMap.get(conversation.id) ?? 0;
    if (unreadCount > 0) {
      await markConversationReadHandler(conversation.id);
    }
  };
  useEffect(() => {
    if (!socket) return;
    const handleConversationChange = (payload: { conversationId: string }) => {
      if (payload.conversationId === selectedConversation?.id) {
        setSelectedConversation(null);
      }
      void queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] });
    };
    socket.on('conversation:removed', handleConversationChange);
    socket.on('conversation:deleted', handleConversationChange);
    return () => {
      socket.off('conversation:removed', handleConversationChange);
      socket.off('conversation:deleted', handleConversationChange);
    };
  }, [socket, selectedConversation?.id, queryClient]);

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
    if (!socket || !activeConversation) return;
    const conversationId = activeConversation.id;
    const joinRoom = () => socket.emit('conversation:join', { conversationId });
    const onMessage = (payload: {
      conversationId: string;
      message: ChatMessage;
      unreadCount: number;
    }) => {
      if (payload.conversationId !== conversationId) return;
      const message = payload.message;
      if (!addMessage(queryClient, conversationId, message)) {
        void queryClient.invalidateQueries({
          queryKey: ['chat', 'messages', conversationId],
        });
      }
      void queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] });
    };
    joinRoom();
    socket.on('connect', joinRoom);
    socket.on('message:new', onMessage);
    return () => {
      socket.emit('conversation:leave', { conversationId });
      socket.off('connect', joinRoom);
      socket.off('message:new', onMessage);
    };
  }, [socket, activeConversation, queryClient]);
  useEffect(() => {
    if (messagesRef.current && lastMessageId) {
      messagesRef.current.scrollTop = messagesRef.current.scrollHeight;
    }
  }, [lastMessageId]);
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

  const submitMessage = async (event: FormEvent) => {
    event.preventDefault();
    if (!canSendMessages) return;
    const content = messageText.trim();
    if (!content || !activeConversation) return;
    try {
      const message = await sendMessageMutation.mutateAsync({
        conversationId: activeConversation.id,
        content,
      });
      if (!addMessage(queryClient, activeConversation.id, message)) {
        void queryClient.invalidateQueries({
          queryKey: ['chat', 'messages', activeConversation.id],
        });
      }
      setMessageText('');
      setNotice('');
    } catch {
      setNotice(text.actionError);
    }
  };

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
    } catch {
      setNotice(text.actionError);
    }
  };

  const removeGroup = async () => {
    if (!activeConversation || !window.confirm(text.confirmDeleteGroup)) return;
    try {
      await deleteGroupMutation.mutateAsync({ conversationId: activeConversation.id });
      setSelectedConversation(null);
      void queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] });
      setNotice('');
    } catch {
      setNotice(text.actionError);
    }
  };

  useEffect(() => {
    const element = messagesRef.current;
    if (!element || !hasMoreMessages) return;
    const sentinel = element.querySelector('[data-chat-messages-sentinel]');
    if (!sentinel) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !fetchingMoreMessages) {
          void fetchMoreMessages();
        }
      },
      { root: element },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMoreMessages, fetchingMoreMessages, fetchMoreMessages, activeConversation?.id]);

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

  const renderContactPicker = (mode: 'group' | 'direct' | 'add') => (
    <div ref={contactsRef} className="h-fit max-h-56 overflow-y-auto rounded-md border">
      {contacts.map((contact) => {
        const isSelected = selectedMemberIds.includes(contact.id);
        const isActiveMember =
          activeConversation?.members.some((member) => member.userId === contact.id) ?? false;
        if (mode === 'add' && isActiveMember) return null;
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
                onClick={() =>
                  mode === 'direct' ? void openDirect(contact) : void manageMember(contact)
                }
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
                {mode === 'direct' ? (
                  <MessageCircle className="text-muted-foreground ml-auto size-4 shrink-0" />
                ) : (
                  <UserPlus className="text-muted-foreground ml-auto size-4 shrink-0" />
                )}
              </button>
            )}
          </div>
        );
      })}
      {fetchingMoreContacts && (
        <>
          <div data-chat-list-sentinel className="h-1" />
          <LoaderCircle className="text-muted-foreground mx-auto my-2 size-4 animate-spin" />
        </>
      )}
      {contactsQuery.isLoading && (
        <p className="text-muted-foreground p-3 text-sm">{text.loading}</p>
      )}
      {!contacts.length && !contactsQuery.isLoading && (
        <p className="text-muted-foreground p-3 text-sm">{text.noPeople}</p>
      )}
    </div>
  );

  const contactSearchInput = (
    <form className="flex items-center gap-2" onSubmit={submitContactSearch}>
      <Input
        value={search}
        aria-label={text.searchPeople}
        placeholder={text.searchPeople}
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
        <span className="text-muted-foreground flex items-center gap-2 text-sm" role="status">
          <span className={`size-2 rounded-full ${connected ? 'bg-green-500' : 'bg-amber-500'}`} />
          {connectionFailed
            ? text.connectionFailed
            : connected
              ? text.connected
              : text.reconnecting}
        </span>
      </header>

      {notice && (
        <div className="bg-destructive/10 text-destructive flex items-center justify-between rounded-md px-3 py-2 text-sm">
          {notice}
          <button type="button" aria-label={text.dismiss} onClick={() => setNotice('')}>
            <X className="size-4" />
          </button>
        </div>
      )}

      <section className="grid h-[calc(100dvh-12rem)] min-h-[34rem] grid-cols-1 grid-rows-[minmax(0,0.42fr)_minmax(0,0.58fr)] overflow-hidden rounded-xl border md:grid-cols-[19rem_minmax(0,1fr)] md:grid-rows-1">
        <aside className="flex h-full min-h-0 flex-col border-b md:border-r md:border-b-0">
          <div className="flex h-[65px] shrink-0 items-center justify-between gap-2 border-b px-3">
            <h2 className="truncate font-semibold">{text.conversations}</h2>
            {(canManageGroups || canSendMessages) && (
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
                  {canSendMessages && (
                    <DropdownMenuItem
                      onSelect={() => {
                        window.setTimeout(() => openDialog('find-people'), 0);
                      }}
                    >
                      <Search />
                      {text.findPeople}
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
          <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto">
            {conversations.map((conversation) => {
              const latest = conversation.messages?.[0];
              const peer = conversation.members.find(
                (member) => member.userId !== currentUserId,
              )?.user;
              return (
                <button
                  type="button"
                  key={conversation.id}
                  onClick={() => {
                    selectConversation(conversation);
                    setNotice('');
                  }}
                  className={`hover:bg-muted/70 flex w-full flex-row items-center border-b px-3 py-3 text-left ${
                    selectedConversation?.id === conversation.id ? 'bg-muted' : ''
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
                    <span className="truncate font-medium">{conversationLabel(conversation)}</span>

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
            <div data-chat-list-sentinel className="h-1" />
            {fetchingMoreConversations && (
              <LoaderCircle className="text-muted-foreground mx-auto my-2 size-4 animate-spin" />
            )}
            {!conversations.length && !loadingConversations && (
              <p className="text-muted-foreground p-4 text-sm">{text.noConversations}</p>
            )}
          </div>
        </aside>

        <div className="flex h-full min-h-0 min-w-0 flex-col">
          {activeConversation ? (
            <>
              <header className="flex h-[65px] shrink-0 items-center justify-between gap-2 border-b px-3">
                <div className="min-w-0">
                  <h2 className="truncate font-semibold">
                    {conversationLabel(activeConversation)}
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
                <div className="flex items-center gap-2">
                  {canManageGroups && activeConversation.type === 'GROUP' && (
                    <details className="relative">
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
                          onClick={() => void removeGroup()}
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
                <form
                  onSubmit={submitMessage}
                  className="flex shrink-0 items-end gap-2 border-t p-3"
                >
                  <Input
                    value={messageText}
                    onChange={(event) => setMessageText(event.target.value)}
                    placeholder={text.messagePlaceholder}
                    maxLength={4000}
                    aria-label={text.messagePlaceholder}
                  />
                  <Button
                    type="submit"
                    size="icon"
                    aria-label={text.send}
                    disabled={!messageText.trim() || sendMessageMutation.isPending}
                  >
                    <Send />
                  </Button>
                </form>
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
            <DialogDescription>{text.searchPeople}</DialogDescription>
          </DialogHeader>
          <Input
            value={groupTitle}
            onChange={(event) => setGroupTitle(event.target.value)}
            placeholder={text.groupName}
            aria-label={text.groupName}
            maxLength={100}
          />
          {contactSearchInput}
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

      <Dialog open={activeDialog === 'find-people'} onOpenChange={(open) => !open && closeDialog()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{text.findPeople}</DialogTitle>
            <DialogDescription>{text.searchPeople}</DialogDescription>
          </DialogHeader>
          {contactSearchInput}
          {hasSubmittedContactSearch && renderContactPicker('direct')}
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
              {contactSearchInput}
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

            <div data-member-list-sentinel className="-mt-1 h-1" />

            {!visibleMembers.length && (
              <p className="text-muted-foreground p-3 text-sm">{text.noPeople}</p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </main>
  );
}
