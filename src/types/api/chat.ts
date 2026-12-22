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

interface UnreadSummaryEntry {
  unreadCount: number;
  conversationId: string;
}

interface ChatConversation {
  id: string;
  createdAt: string;
  updatedAt: string;
  unreadCount: number;
  title: null | string;
  messages?: ChatMessage[];
  type: 'GROUP' | 'DIRECT';
  createdById: null | string;
  _count?: { members: number };
  members: { user: ChatUser; userId: string }[];
}

type ChatResponse<T> = SuccessResponse<T>;

// Request
interface ChatListRequest {
  page: number;
  limit: number;
}

interface SendChatMessageRequest {
  content: string;
  conversationId: string;
}

interface ChatSearchUsersRequest extends ChatListRequest {
  search?: string;
}

interface ListChatMessagesRequest extends ChatListRequest {
  conversationId: string;
}

interface ListConversationsRequest extends ChatListRequest {
  search?: string;
  type?: 'GROUP' | 'DIRECT';
}

interface GetConversationRequest {
  conversationId: string;
}

interface MarkConversationReadRequest {
  conversationId: string;
}

interface FindDirectConversationRequest {
  targetUserId: string;
}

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

interface RemoveConversationMemberRequest {
  memberId: string;
  conversationId: string;
}

interface ManageConversationMembersRequest {
  memberIds: string[];
  conversationId: string;
}

// Response
type UnreadSummaryResponse = ChatResponse<{
  unreadConversationCount: number;
  conversationUnreadCounts: UnreadSummaryEntry[];
}>;

type SearchChatUsersResponse = ChatResponse<PaginatedData<ChatUser>>;

type SendChatMessageResponse = ChatResponse<ChatMessage>;

type ListChatMessagesResponse = ChatResponse<PaginatedData<ChatMessage>>;

type GetConversationResponse = ChatResponse<ChatConversation>;

type ListConversationsResponse = ChatResponse<PaginatedData<ChatConversation>>;

type MarkConversationReadResponse = ChatResponse<{
  reset: boolean;
  unreadCount: number;
  conversationId: string;
}>;

type FindDirectConversationResponse = ChatResponse<null | ChatConversation>;

type CreateGroupConversationResponse = ChatResponse<ChatConversation>;

type DeleteGroupConversationResponse = ChatResponse<{
  deleted: boolean;
  conversationId: string;
}>;

type UpdateGroupConversationResponse = ChatResponse<ChatConversation>;

type CreateDirectConversationResponse = ChatResponse<ChatConversation>;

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
  GetConversationRequest,
  SendChatMessageRequest,
  ChatSearchUsersRequest,
  ListChatMessagesRequest,
  ListConversationsRequest,
  MarkConversationReadRequest,
  FindDirectConversationRequest,
  CreateGroupConversationRequest,
  DeleteGroupConversationRequest,
  UpdateGroupConversationRequest,
  CreateDirectConversationRequest,
  RemoveConversationMemberRequest,
  ManageConversationMembersRequest,

  // Response
  UnreadSummaryResponse,
  GetConversationResponse,
  SearchChatUsersResponse,
  SendChatMessageResponse,
  ListChatMessagesResponse,
  ListConversationsResponse,
  MarkConversationReadResponse,
  FindDirectConversationResponse,
  CreateGroupConversationResponse,
  DeleteGroupConversationResponse,
  UpdateGroupConversationResponse,
  CreateDirectConversationResponse,
  RemoveConversationMemberResponse,
  ManageConversationMembersResponse,
};
