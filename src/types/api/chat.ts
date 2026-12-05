import type { PaginatedData, SuccessResponse } from './api-response';

interface ChatUser {
  id: string;
  avatar: null | string;
  fullName: null | string;
  username: null | string;
}

interface ChatMessage {
  id: string;
  content: string;
  sender: ChatUser;
  senderId: string;
  createdAt: string;
  conversationId: string;
}

interface ChatConversation {
  id: string;
  createdAt: string;
  updatedAt: string;
  title: null | string;
  messages?: ChatMessage[];
  type: 'GROUP' | 'DIRECT';
  _count?: { members: number };
  members: { userId: string; user: ChatUser }[];
}

interface UnreadSummaryEntry {
  unreadCount: number;
  conversationId: string;
}

// Request
interface ChatListRequest {
  page: number;
  limit: number;
}

interface ChatSearchUsersRequest extends ChatListRequest {
  search?: string;
}

interface MarkConversationReadRequest {
  conversationId: string;
}

// Response
type ChatResponse<T> = SuccessResponse<T> & { data: T };

type IceServersResponse = ChatResponse<{ iceServers: RTCIceServer[] }>;

type UnreadSummaryResponse = ChatResponse<{
  unreadConversationCount: number;
  conversationUnreadCounts: UnreadSummaryEntry[];
}>;

interface SendChatMessageRequest {
  content: string;
  conversationId: string;
}

interface ListChatMessagesRequest extends ChatListRequest {
  conversationId: string;
}

type SearchChatUsersResponse = ChatResponse<PaginatedData<ChatUser>>;

type SendChatMessageResponse = ChatResponse<ChatMessage>;

type ListChatMessagesResponse = ChatResponse<PaginatedData<ChatMessage>>;

type ListConversationsResponse = ChatResponse<PaginatedData<ChatConversation>>;

type MarkConversationReadResponse = ChatResponse<{
  reset: boolean;
  unreadCount: number;
  conversationId: string;
}>;

interface CreateGroupConversationRequest {
  title: string;
  memberIds: string[];
}

interface DeleteGroupConversationRequest {
  conversationId: string;
}

interface UpdateGroupConversationRequest {
  title: string;
  conversationId: string;
}

interface CreateDirectConversationRequest {
  targetUserId: string;
}

type CreateGroupConversationResponse = ChatResponse<ChatConversation>;

type DeleteGroupConversationResponse = ChatResponse<{
  deleted: boolean;
  conversationId: string;
}>;

interface RemoveConversationMemberRequest {
  memberId: string;
  conversationId: string;
}

type UpdateGroupConversationResponse = ChatResponse<ChatConversation>;

type CreateDirectConversationResponse = ChatResponse<ChatConversation>;

interface ManageConversationMembersRequest {
  memberIds: string[];
  conversationId: string;
}

type RemoveConversationMemberResponse = ChatResponse<{
  memberId: string;
  removed: boolean;
  conversationId: string;
}>;

type ManageConversationMembersResponse = ChatResponse<ChatConversation>;

export type {
  ChatUser,
  ChatMessage,
  ChatConversation,
  UnreadSummaryEntry,

  //Request
  ChatListRequest,
  ChatSearchUsersRequest,
  MarkConversationReadRequest,

  // Response
  IceServersResponse,
  UnreadSummaryResponse,
  SendChatMessageRequest,
  ListChatMessagesRequest,
  SearchChatUsersResponse,
  SendChatMessageResponse,
  ListChatMessagesResponse,
  ListConversationsResponse,
  MarkConversationReadResponse,
  CreateGroupConversationRequest,
  DeleteGroupConversationRequest,
  UpdateGroupConversationRequest,
  CreateDirectConversationRequest,
  CreateGroupConversationResponse,
  DeleteGroupConversationResponse,
  RemoveConversationMemberRequest,
  UpdateGroupConversationResponse,
  CreateDirectConversationResponse,
  ManageConversationMembersRequest,
  RemoveConversationMemberResponse,
  ManageConversationMembersResponse,
};
