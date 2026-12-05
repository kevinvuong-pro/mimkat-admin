'use client';

import {
  X,
  Send,
  Check,
  Video,
  Users,
  Search,
  PhoneOff,
  UserPlus,
  LoaderCircle,
  MessageCircle,
} from 'lucide-react';
import type { Socket } from 'socket.io-client';
import { useRef, useMemo, useState, useEffect, useCallback, type FormEvent } from 'react';
import { useQuery, useMutation, useQueryClient, useInfiniteQuery } from '@tanstack/react-query';

import {
  getIceServers,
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
import { useI18n } from '@/context/i18n';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useChatSocket } from '@/hooks/use-chat-socket';
import type { ChatUser, ChatMessage, ChatConversation } from '@/types';

const PAGE_SIZE = 20;

interface ChatWorkspaceProps {
  currentUserId: string;
  canManageGroups: boolean;
}

interface IncomingSignal {
  senderId: string;
  conversationId: string;
  candidate?: RTCIceCandidateInit;
  description?: RTCSessionDescriptionInit;
  kind: 'end' | 'offer' | 'answer' | 'ice-candidate';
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

function createPeerConnection(
  socket: Socket,
  conversationId: string,
  iceServers: RTCIceServer[],
  onRemoteStream: (stream: MediaStream) => void,
  onError: () => void,
) {
  const peer = new RTCPeerConnection({ iceServers });
  peer.onicecandidate = ({ candidate }) => {
    if (candidate) {
      socket.emit('call:signal', {
        conversationId,
        kind: 'ice-candidate',
        candidate: candidate.toJSON(),
      });
    }
  };
  peer.ontrack = ({ streams }) => {
    if (streams[0]) onRemoteStream(streams[0]);
  };
  peer.onconnectionstatechange = () => {
    if (peer.connectionState === 'failed') onError();
  };
  return peer;
}

export function ChatWorkspace({ currentUserId, canManageGroups }: ChatWorkspaceProps) {
  const { t } = useI18n();
  const { socket, connected, connectionFailed } = useChatSocket();

  const queryClient = useQueryClient();
  const listRef = useRef<HTMLDivElement>(null);
  const contactsRef = useRef<HTMLDivElement>(null);
  const messagesRef = useRef<HTMLDivElement>(null);
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const peerRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const pendingCandidatesRef = useRef<RTCIceCandidateInit[]>([]);

  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [groupTitle, setGroupTitle] = useState('');
  const [groupMode, setGroupMode] = useState(false);
  const [messageText, setMessageText] = useState('');
  const [callActive, setCallActive] = useState(false);
  const [groupTitleDraft, setGroupTitleDraft] = useState('');
  const [submittedSearch, setSubmittedSearch] = useState('');
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [incomingOffer, setIncomingOffer] = useState<RTCSessionDescriptionInit | null>(null);
  const [selectedConversation, setSelectedConversation] = useState<ChatConversation | null>(null);

  const text = t.chat;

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
    queryKey: ['chat', 'messages', selectedConversation?.id],
    getNextPageParam: (lastPage) =>
      lastPage.meta.hasNextPage ? lastPage.meta.page + 1 : undefined,
  });
  const iceServersQuery = useQuery({
    queryFn: getIceServers,
    staleTime: 60 * 60 * 1000,
    queryKey: ['chat', 'ice-servers'],
    enabled: Boolean(selectedConversation?.type === 'DIRECT'),
  });

  const conversations = conversationsQuery.data?.pages.flatMap((page) => page.items) ?? [];
  const contacts = contactsQuery.data?.pages.flatMap((page) => page.items) ?? [];
  const messages = useMemo(
    () => messagesQuery.data?.pages.flatMap((page) => page.items).reverse() ?? [],
    [messagesQuery.data],
  );
  const activeConversation =
    conversations.find((conversation) => conversation.id === selectedConversation?.id) ??
    selectedConversation;
  const lastMessageId = messages.at(-1)?.id;
  const conversationLabel = (conversation: ChatConversation) => {
    if (conversation.type === 'GROUP') return conversation.title || text.group;
    const peer = conversation.members.find((member) => member.userId !== currentUserId)?.user;
    return peer ? displayUser(peer) : text.privateChat;
  };

  const sendMessageMutation = useMutation({ mutationFn: sendChatMessage });
  const markReadMutation = useMutation({ mutationFn: markConversationRead });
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
  const selectConversation = (conversation: ChatConversation) => {
    setSelectedConversation(conversation);
    setGroupTitleDraft(conversation.title ?? '');
    markReadMutation.mutate({ conversationId: conversation.id });
  };
  const finishCall = useCallback(
    (notifyPeer: boolean) => {
      if (notifyPeer && selectedConversation?.id && socket) {
        socket.emit('call:signal', { conversationId: selectedConversation.id, kind: 'end' });
      }
      peerRef.current?.close();
      peerRef.current = null;
      localStreamRef.current?.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
      setLocalStream(null);
      setRemoteStream(null);
      setCallActive(false);
      setIncomingOffer(null);
      pendingCandidatesRef.current = [];
    },
    [selectedConversation, socket],
  );
  async function flushPendingCandidates(peer: RTCPeerConnection) {
    const candidates = pendingCandidatesRef.current.splice(0);
    await Promise.all(candidates.map((candidate) => peer.addIceCandidate(candidate)));
  }

  useEffect(() => {
    if (!socket) return;
    const handleConversationChange = (payload: { conversationId: string }) => {
      if (payload.conversationId === selectedConversation?.id) {
        finishCall(false);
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
  }, [socket, selectedConversation?.id, queryClient, finishCall]);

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
  }, [hasMoreContacts, fetchingMoreContacts, fetchMoreContacts]);

  useEffect(() => {
    if (!socket || !activeConversation) return;
    const conversationId = activeConversation.id;
    const joinRoom = () => socket.emit('conversation:join', { conversationId });
    const onMessage = (message: ChatMessage) => {
      if (message.conversationId !== conversationId) return;
      if (!addMessage(queryClient, conversationId, message)) {
        void queryClient.invalidateQueries({
          queryKey: ['chat', 'messages', conversationId],
        });
      }
      void queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] });
    };
    const onSignal = async (signal: IncomingSignal) => {
      if (signal.conversationId !== conversationId) return;
      if (signal.kind === 'end') {
        finishCall(false);
      } else if (signal.kind === 'offer' && signal.description) {
        setIncomingOffer(signal.description);
      } else if (signal.kind === 'answer' && signal.description && peerRef.current) {
        try {
          await peerRef.current.setRemoteDescription(signal.description);
          await flushPendingCandidates(peerRef.current);
        } catch {
          setNotice(text.callError);
        }
      } else if (
        signal.kind === 'ice-candidate' &&
        signal.candidate &&
        peerRef.current?.remoteDescription
      ) {
        void peerRef.current
          .addIceCandidate(signal.candidate)
          .catch(() => setNotice(text.callError));
      } else if (signal.kind === 'ice-candidate' && signal.candidate) {
        pendingCandidatesRef.current.push(signal.candidate);
      }
    };
    joinRoom();
    socket.on('connect', joinRoom);
    socket.on('message:new', onMessage);
    socket.on('call:signal', onSignal);
    return () => {
      socket.emit('conversation:leave', { conversationId });
      socket.off('connect', joinRoom);
      socket.off('message:new', onMessage);
      socket.off('call:signal', onSignal);
      finishCall(false);
    };
    // The effect intentionally binds handlers to the active conversation only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [socket, activeConversation?.id, queryClient, text.callError, finishCall]);

  useEffect(() => {
    if (localVideoRef.current) localVideoRef.current.srcObject = localStream;
  }, [localStream, callActive, incomingOffer]);
  useEffect(() => {
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = remoteStream;
  }, [remoteStream]);
  useEffect(() => {
    if (messagesRef.current && lastMessageId) {
      messagesRef.current.scrollTop = messagesRef.current.scrollHeight;
    }
  }, [lastMessageId]);
  useEffect(
    () => () => {
      localStreamRef.current?.getTracks().forEach((track) => track.stop());
      peerRef.current?.close();
    },
    [],
  );

  const startCall = async () => {
    if (!socket || !activeConversation || !iceServersQuery.data) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
      localStreamRef.current = stream;
      setLocalStream(stream);
      const peer = createPeerConnection(
        socket,
        activeConversation.id,
        iceServersQuery.data.iceServers,
        setRemoteStream,
        () => setNotice(text.callError),
      );
      peerRef.current = peer;
      stream.getTracks().forEach((track) => peer.addTrack(track, stream));
      const offer = await peer.createOffer();
      await peer.setLocalDescription(offer);
      socket.emit('call:signal', {
        conversationId: activeConversation.id,
        kind: 'offer',
        description: { type: offer.type, sdp: offer.sdp },
      });
      setCallActive(true);
      setNotice('');
    } catch {
      finishCall(false);
      setNotice(text.callError);
    }
  };

  const answerCall = async () => {
    if (!socket || !activeConversation || !incomingOffer || !iceServersQuery.data) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
      localStreamRef.current = stream;
      setLocalStream(stream);
      const peer = createPeerConnection(
        socket,
        activeConversation.id,
        iceServersQuery.data.iceServers,
        setRemoteStream,
        () => setNotice(text.callError),
      );
      peerRef.current = peer;
      stream.getTracks().forEach((track) => peer.addTrack(track, stream));
      await peer.setRemoteDescription(incomingOffer);
      await flushPendingCandidates(peer);
      const answer = await peer.createAnswer();
      await peer.setLocalDescription(answer);
      socket.emit('call:signal', {
        conversationId: activeConversation.id,
        kind: 'answer',
        description: { type: answer.type, sdp: answer.sdp },
      });
      setIncomingOffer(null);
      setCallActive(true);
      setNotice('');
    } catch {
      finishCall(false);
      setNotice(text.callError);
    }
  };

  const openDirect = async (target: ChatUser) => {
    try {
      const conversation = await createDirectMutation.mutateAsync({ targetUserId: target.id });
      selectConversation(conversation);
      void queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] });
      setNotice('');
    } catch {
      setNotice(text.actionError);
    }
  };

  const submitGroup = async (event: FormEvent) => {
    event.preventDefault();
    if (!groupTitle.trim()) return;
    try {
      const conversation = await createGroupMutation.mutateAsync({
        title: groupTitle.trim(),
        memberIds: selectedMemberIds,
      });
      selectConversation(conversation);
      setGroupMode(false);
      setGroupTitle('');
      setSelectedMemberIds([]);
      void queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] });
      setNotice('');
    } catch {
      setNotice(text.actionError);
    }
  };

  const submitMessage = async (event: FormEvent) => {
    event.preventDefault();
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
      if (updated) setSelectedConversation(updated);
      else {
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

      <section className="grid min-h-[34rem] flex-1 grid-cols-1 overflow-hidden rounded-xl border md:grid-cols-[19rem_minmax(0,1fr)]">
        <aside className="flex min-h-72 flex-col border-b md:border-r md:border-b-0">
          <div className="min-h-[65px] space-y-3 border-b p-3">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">{text.conversations}</h2>
              {canManageGroups && (
                <Button
                  type="button"
                  size="sm"
                  variant={groupMode ? 'secondary' : 'outline'}
                  onClick={() => setGroupMode((value) => !value)}
                >
                  {groupMode ? <X /> : <Users />}
                  {groupMode ? text.cancel : text.createGroup}
                </Button>
              )}
            </div>
            {groupMode && (
              <form className="space-y-2" onSubmit={submitGroup}>
                <Input
                  value={groupTitle}
                  onChange={(event) => setGroupTitle(event.target.value)}
                  placeholder={text.groupName}
                  maxLength={100}
                  required
                />
                <Button
                  type="submit"
                  size="sm"
                  className="w-full"
                  disabled={!groupTitle.trim() || createGroupMutation.isPending}
                >
                  {createGroupMutation.isPending ? (
                    <LoaderCircle className="animate-spin" />
                  ) : (
                    <Check />
                  )}
                  {text.createGroup}
                </Button>
              </form>
            )}
          </div>
          <div ref={listRef} className="max-h-60 overflow-y-auto md:max-h-[38%]">
            {conversations.map((conversation) => {
              const latest = conversation.messages?.[0];
              return (
                <button
                  type="button"
                  key={conversation.id}
                  onClick={() => {
                    selectConversation(conversation);
                    setNotice('');
                  }}
                  className={`hover:bg-muted/70 flex w-full flex-col items-start border-b px-3 py-3 text-left ${
                    selectedConversation?.id === conversation.id ? 'bg-muted' : ''
                  }`}
                >
                  <span className="w-full truncate font-medium">
                    {conversationLabel(conversation)}
                  </span>
                  <span className="text-muted-foreground w-full truncate text-xs">
                    {latest ? `${displayUser(latest.sender)}: ${latest.content}` : text.noMessages}
                  </span>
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

          <div className="flex min-h-0 flex-1 flex-col border-t">
            <form className="flex items-center gap-2 border-b p-3" onSubmit={submitContactSearch}>
              <Search className="text-muted-foreground size-4 shrink-0" />
              <Input
                value={search}
                aria-label={text.searchPeople}
                placeholder={text.searchPeople}
                onChange={(event) => setSearch(event.target.value)}
                className="h-8 border-0 shadow-none focus-visible:ring-0"
              />
            </form>
            <div ref={contactsRef} className="max-h-56 flex-1 overflow-y-auto md:max-h-none">
              {contacts.map((contact) => {
                const isSelected = selectedMemberIds.includes(contact.id);
                const isActiveMember =
                  activeConversation?.members.some((member) => member.userId === contact.id) ??
                  false;
                return (
                  <div
                    key={contact.id}
                    className="hover:bg-muted/50 flex items-center gap-1 border-b px-2"
                  >
                    {groupMode ? (
                      <button
                        type="button"
                        onClick={() => toggleMember(contact.id)}
                        aria-pressed={isSelected}
                        className="flex min-w-0 flex-1 items-center gap-2 py-2 text-left text-sm"
                      >
                        <span className="border-input flex size-4 shrink-0 items-center justify-center rounded border">
                          {isSelected && <Check className="size-3" />}
                        </span>
                        <span className="truncate">{displayUser(contact)}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void openDirect(contact)}
                        className="flex min-w-0 flex-1 items-center gap-2 py-2 text-left text-sm"
                      >
                        <MessageCircle className="text-muted-foreground size-4 shrink-0" />
                        <span className="truncate">{displayUser(contact)}</span>
                      </button>
                    )}
                    {canManageGroups && activeConversation?.type === 'GROUP' && (
                      <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        aria-label={isActiveMember ? text.removeMember : text.addMember}
                        title={isActiveMember ? text.removeMember : text.addMember}
                        disabled={contact.id === currentUserId}
                        onClick={() => void manageMember(contact)}
                      >
                        {isActiveMember ? <X /> : <UserPlus />}
                      </Button>
                    )}
                  </div>
                );
              })}
              <div data-chat-list-sentinel className="h-1" />
              {fetchingMoreContacts && (
                <LoaderCircle className="text-muted-foreground mx-auto my-2 size-4 animate-spin" />
              )}
              {contactsQuery.isLoading && (
                <p className="text-muted-foreground p-3 text-sm">{text.loading}</p>
              )}
              {!contacts.length && !contactsQuery.isLoading && (
                <p className="text-muted-foreground p-3 text-sm">{text.noPeople}</p>
              )}
            </div>
          </div>
        </aside>

        <div className="flex min-h-[32rem] min-w-0 flex-col">
          {activeConversation ? (
            <>
              <header className="flex min-h-[65px] flex-wrap items-center justify-between gap-2 border-b p-3">
                <div className="min-w-0">
                  <h2 className="truncate font-semibold">
                    {conversationLabel(activeConversation)}
                  </h2>
                  <p className="text-muted-foreground text-xs">
                    {activeConversation.type === 'GROUP'
                      ? `${activeConversation.members.length} ${text.members}`
                      : text.privateChat}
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
                  {activeConversation.type === 'DIRECT' && !incomingOffer && !callActive && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={!connected || iceServersQuery.isLoading || iceServersQuery.isError}
                      onClick={() => void startCall()}
                    >
                      <Video />
                      {text.videoCall}
                    </Button>
                  )}
                  {(callActive || incomingOffer) && (
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      onClick={() => finishCall(true)}
                    >
                      <PhoneOff />
                      {text.endCall}
                    </Button>
                  )}
                </div>
              </header>

              {activeConversation.type === 'GROUP' && canManageGroups && (
                <div className="border-b px-3 py-2">
                  <p className="text-muted-foreground mb-1 flex items-center gap-1 text-xs">
                    <Users className="size-3" /> {text.members}
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {activeConversation.members.map((member) => (
                      <span key={member.userId} className="bg-muted rounded px-2 py-1 text-xs">
                        {displayUser(member.user)}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {(incomingOffer || callActive) && (
                <div className="bg-muted/20 grid grid-cols-2 gap-2 border-b p-3">
                  {incomingOffer && (
                    <div className="col-span-2 flex items-center justify-between">
                      <span className="text-sm">{text.incomingCall}</span>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          disabled={iceServersQuery.isLoading || iceServersQuery.isError}
                          onClick={() => void answerCall()}
                        >
                          <Video /> {text.answer}
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => finishCall(true)}>
                          {text.decline}
                        </Button>
                      </div>
                    </div>
                  )}
                  <div className="space-y-1">
                    <p className="text-muted-foreground text-xs font-medium">
                      {conversationLabel(activeConversation)}
                    </p>
                    <video
                      ref={remoteVideoRef}
                      autoPlay
                      playsInline
                      className="bg-muted max-h-48 w-full rounded-md"
                    />
                  </div>
                  <div className="space-y-1">
                    <p className="text-muted-foreground text-xs font-medium">{text.you}</p>
                    <video
                      ref={localVideoRef}
                      autoPlay
                      playsInline
                      muted
                      className="bg-muted max-h-48 w-full rounded-md"
                    />
                  </div>
                </div>
              )}

              <div ref={messagesRef} className="flex-1 space-y-3 overflow-y-auto p-4">
                <div data-chat-messages-sentinel className="h-1" />
                {fetchingMoreMessages && (
                  <LoaderCircle className="text-muted-foreground mx-auto size-4 animate-spin" />
                )}
                {messages.map((message) => {
                  const ownMessage = message.senderId === currentUserId;
                  return (
                    <div
                      key={message.id}
                      className={`flex ${ownMessage ? 'justify-end' : 'justify-start'}`}
                    >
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
              <form onSubmit={submitMessage} className="flex items-end gap-2 border-t p-3">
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
            </>
          ) : (
            <div className="text-muted-foreground flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
              <MessageCircle className="size-10 opacity-50" />
              <p>{text.selectConversation}</p>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
