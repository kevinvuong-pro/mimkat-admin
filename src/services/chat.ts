import type {
  IceServersResponse,
  UnreadSummaryResponse,
  ChatSearchUsersRequest,
  SendChatMessageRequest,
  ListChatMessagesRequest,
  SearchChatUsersResponse,
  SendChatMessageResponse,
  ListConversationsRequest,
  ListChatMessagesResponse,
  ListConversationsResponse,
  MarkConversationReadRequest,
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
} from '@/types';
import { apiClient } from '@/lib/api/api-client';
import { handleApiError } from '@/lib/api/error-handler';

async function getIceServers() {
  try {
    const endpoint = '/chat/ice-servers';

    const response: IceServersResponse = await apiClient.get(endpoint);

    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
}

async function searchChatUsers(data: ChatSearchUsersRequest) {
  try {
    const endpoint = '/chat/users';

    const response: SearchChatUsersResponse = await apiClient.get(endpoint, { params: data });

    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
}

async function sendChatMessage(data: SendChatMessageRequest) {
  try {
    const endpoint = `/chat/conversations/${data.conversationId}/messages`;

    const response: SendChatMessageResponse = await apiClient.post(endpoint, {
      content: data.content,
    });

    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
}

async function getUnreadSummary() {
  try {
    const endpoint = '/chat/unread-summary';

    const response: UnreadSummaryResponse = await apiClient.get(endpoint);

    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
}

async function listChatMessages(data: ListChatMessagesRequest) {
  try {
    const endpoint = `/chat/conversations/${data.conversationId}/messages`;

    const response: ListChatMessagesResponse = await apiClient.get(endpoint, {
      params: { page: data.page, limit: data.limit },
    });

    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
}

async function listConversations(data: ListConversationsRequest) {
  try {
    const endpoint = '/chat/conversations';

    const response: ListConversationsResponse = await apiClient.get(endpoint, { params: data });

    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
}

async function markConversationRead(data: MarkConversationReadRequest) {
  try {
    const endpoint = `/chat/conversations/${data.conversationId}/read`;

    const response: MarkConversationReadResponse = await apiClient.post(endpoint);

    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
}

async function addConversationMembers(data: ManageConversationMembersRequest) {
  try {
    const endpoint = `/chat/conversations/${data.conversationId}/members`;

    const response: ManageConversationMembersResponse = await apiClient.post(endpoint, {
      memberIds: data.memberIds,
    });

    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
}

async function createGroupConversation(data: CreateGroupConversationRequest) {
  try {
    const endpoint = '/chat/conversations/groups';

    const response: CreateGroupConversationResponse = await apiClient.post(endpoint, data);

    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
}

async function deleteGroupConversation(data: DeleteGroupConversationRequest) {
  try {
    const endpoint = `/chat/conversations/${data.conversationId}`;

    const response: DeleteGroupConversationResponse = await apiClient.delete(endpoint);

    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
}

async function updateGroupConversation(data: UpdateGroupConversationRequest) {
  try {
    const endpoint = `/chat/conversations/${data.conversationId}`;

    const response: UpdateGroupConversationResponse = await apiClient.patch(endpoint, {
      title: data.title,
    });

    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
}

async function createDirectConversation(data: CreateDirectConversationRequest) {
  try {
    const endpoint = '/chat/conversations/direct';

    const response: CreateDirectConversationResponse = await apiClient.post(endpoint, data);

    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
}

async function removeConversationMember(data: RemoveConversationMemberRequest) {
  try {
    const endpoint = `/chat/conversations/${data.conversationId}/members/${data.memberId}`;

    const response: RemoveConversationMemberResponse = await apiClient.delete(endpoint);

    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
}

export {
  getIceServers,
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
  createDirectConversation,
  removeConversationMember,
};
