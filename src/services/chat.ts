import type {
  ChatListRequest,
  IceServersResponse,
  UnreadSummaryResponse,
  ChatSearchUsersRequest,
  SendChatMessageRequest,
  ListChatMessagesRequest,
  SearchChatUsersResponse,
  SendChatMessageResponse,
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

export async function listConversations(data: ChatListRequest) {
  try {
    const enpoint = '/chat/conversations';

    const response: ListConversationsResponse = await apiClient.get(enpoint, { params: data });

    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
}

export async function searchChatUsers(data: ChatSearchUsersRequest) {
  try {
    const enpoint = '/chat/users';

    const response: SearchChatUsersResponse = await apiClient.get(enpoint, { params: data });

    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
}

export async function listChatMessages(data: ListChatMessagesRequest) {
  try {
    const enpoint = `/chat/conversations/${data.conversationId}/messages`;

    const response: ListChatMessagesResponse = await apiClient.get(enpoint, {
      params: { page: data.page, limit: data.limit },
    });

    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
}

export async function createDirectConversation(data: CreateDirectConversationRequest) {
  try {
    const enpoint = '/chat/conversations/direct';

    const response: CreateDirectConversationResponse = await apiClient.post(enpoint, data);

    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
}

export async function createGroupConversation(data: CreateGroupConversationRequest) {
  try {
    const enpoint = '/chat/conversations/groups';

    const response: CreateGroupConversationResponse = await apiClient.post(enpoint, data);

    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
}

export async function updateGroupConversation(data: UpdateGroupConversationRequest) {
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

export async function addConversationMembers(data: ManageConversationMembersRequest) {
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

export async function removeConversationMember(data: RemoveConversationMemberRequest) {
  try {
    const endpoint = `/chat/conversations/${data.conversationId}/members/${data.memberId}`;

    const response: RemoveConversationMemberResponse = await apiClient.delete(endpoint);

    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
}

export async function deleteGroupConversation(data: DeleteGroupConversationRequest) {
  try {
    const endpoint = `/chat/conversations/${data.conversationId}`;

    const response: DeleteGroupConversationResponse = await apiClient.delete(endpoint);

    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
}

export async function sendChatMessage(data: SendChatMessageRequest) {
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

export async function getIceServers() {
  try {
    const endpoint = '/chat/ice-servers';

    const response: IceServersResponse = await apiClient.get(endpoint);

    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
}

export async function markConversationRead(data: MarkConversationReadRequest) {
  try {
    const endpoint = `/chat/conversations/${data.conversationId}/read`;

    const response: MarkConversationReadResponse = await apiClient.post(endpoint);

    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
}

export async function getUnreadSummary() {
  try {
    const endpoint = '/chat/unread-summary';

    const response: UnreadSummaryResponse = await apiClient.get(endpoint);

    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
}
