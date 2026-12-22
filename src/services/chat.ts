import type {
  UnreadSummaryResponse,
  ChatSearchUsersRequest,
  GetConversationRequest,
  SendChatMessageRequest,
  GetConversationResponse,
  ListChatMessagesRequest,
  SearchChatUsersResponse,
  SendChatMessageResponse,
  ListChatMessagesResponse,
  ListConversationsRequest,
  ListConversationsResponse,
  MarkConversationReadRequest,
  MarkConversationReadResponse,
  FindDirectConversationRequest,
  CreateGroupConversationRequest,
  DeleteGroupConversationRequest,
  FindDirectConversationResponse,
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
} from '@/types';
import { apiClient } from '@/lib/api/api-client';
import { executeRequest } from '@/lib/api/error-handler';

const searchChatUsers = (data: ChatSearchUsersRequest) =>
  executeRequest<SearchChatUsersResponse['data']>(() =>
    apiClient.get('/chat/users', { params: data }),
  );

const sendChatMessage = (data: SendChatMessageRequest) =>
  executeRequest<SendChatMessageResponse['data']>(() =>
    apiClient.post(`/chat/conversations/${encodeURIComponent(data.conversationId)}/messages`, {
      content: data.content,
    }),
  );

const getUnreadSummary = () =>
  executeRequest<UnreadSummaryResponse['data']>(() => apiClient.get('/chat/unread-summary'));

const listChatMessages = (data: ListChatMessagesRequest) =>
  executeRequest<ListChatMessagesResponse['data']>(() =>
    apiClient.get(`/chat/conversations/${encodeURIComponent(data.conversationId)}/messages`, {
      params: { page: data.page, limit: data.limit },
    }),
  );

const getConversation = (data: GetConversationRequest) =>
  executeRequest<GetConversationResponse['data']>(() =>
    apiClient.get(`/chat/conversations/${encodeURIComponent(data.conversationId)}`),
  );

const listConversations = (data: ListConversationsRequest) =>
  executeRequest<ListConversationsResponse['data']>(() =>
    apiClient.get('/chat/conversations', { params: data }),
  );

const markConversationRead = (data: MarkConversationReadRequest) =>
  executeRequest<MarkConversationReadResponse['data']>(() =>
    apiClient.post(`/chat/conversations/${encodeURIComponent(data.conversationId)}/read`),
  );

const addConversationMembers = (data: ManageConversationMembersRequest) =>
  executeRequest<ManageConversationMembersResponse['data']>(() =>
    apiClient.post(`/chat/conversations/${encodeURIComponent(data.conversationId)}/members`, {
      memberIds: data.memberIds,
    }),
  );

const createGroupConversation = (data: CreateGroupConversationRequest) =>
  executeRequest<CreateGroupConversationResponse['data']>(() =>
    apiClient.post('/chat/conversations/groups', data),
  );

const deleteGroupConversation = (data: DeleteGroupConversationRequest) =>
  executeRequest<DeleteGroupConversationResponse['data']>(() =>
    apiClient.delete(`/chat/conversations/${encodeURIComponent(data.conversationId)}`),
  );

const updateGroupConversation = (data: UpdateGroupConversationRequest) =>
  executeRequest<UpdateGroupConversationResponse['data']>(() =>
    apiClient.patch(`/chat/conversations/${encodeURIComponent(data.conversationId)}`, {
      title: data.title,
    }),
  );

const findDirectConversation = (data: FindDirectConversationRequest) =>
  executeRequest<FindDirectConversationResponse['data']>(() =>
    apiClient.get(`/chat/conversations/direct/${encodeURIComponent(data.targetUserId)}`),
  );

const createDirectConversation = (data: CreateDirectConversationRequest) =>
  executeRequest<CreateDirectConversationResponse['data']>(() =>
    apiClient.post('/chat/conversations/direct', data),
  );

const removeConversationMember = (data: RemoveConversationMemberRequest) =>
  executeRequest<RemoveConversationMemberResponse['data']>(() =>
    apiClient.delete(
      `/chat/conversations/${encodeURIComponent(data.conversationId)}/members/${encodeURIComponent(data.memberId)}`,
    ),
  );

export {
  getConversation,
  searchChatUsers,
  sendChatMessage,
  getUnreadSummary,
  listChatMessages,
  listConversations,
  markConversationRead,
  addConversationMembers,
  createGroupConversation,
  deleteGroupConversation,
  updateGroupConversation,
  findDirectConversation,
  createDirectConversation,
  removeConversationMember,
};
