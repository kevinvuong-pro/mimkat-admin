import type {
  AlbumItem,
  MediaItem,
  PersonItem,
  CalendarType,
  ClanEventItem,
  GenealogyItem,
  MembershipRole,
  MediaVisibility,
  PaginatedResult,
  MembershipStatus,
  PersonDetailItem,
  TimelineEventItem,
  ApprovalActionType,
  ApprovalRequestItem,
  CreateMarriagePayload,
  DiscoverGenealogyItem,
  UpdateMarriagePayload,
  GenealogyMembershipItem,
  TraditionalTreeResponse,
  CreateParentChildPayload,
  UpdateParentChildPayload,
  AddGenealogyMemberPayload,
  UpdateGenealogyMemberPayload,
} from '@/types/giapha';
import { apiClient } from '@/lib/api/api-client';
import { executeRequest } from '@/lib/api/error-handler';

// --- Genealogies ---
export const listGenealogies = (params?: { page?: number; limit?: number; search?: string }) =>
  executeRequest<PaginatedResult<GenealogyItem>>(() => apiClient.get('/genealogies', { params }));

export const getGenealogy = (id: string) =>
  executeRequest<GenealogyItem>(() => apiClient.get(`/genealogies/${id}`));

export const createGenealogy = (data: {
  name: string;
  surname?: string;
  description?: string;
  originPlace?: string;
}) => executeRequest<GenealogyItem>(() => apiClient.post('/genealogies', data));

export const updateGenealogy = (
  id: string,
  data: {
    name?: string;
    surname?: string;
    description?: string;
    originPlace?: string;
  },
) => executeRequest<GenealogyItem>(() => apiClient.patch(`/genealogies/${id}`, data));

export const deleteGenealogy = (id: string) =>
  executeRequest<{ id: string; deleted: boolean }>(() => apiClient.delete(`/genealogies/${id}`));

// --- Genealogy Persons (Tộc nhân) ---
export const listGenealogyPersons = (
  genealogyId: string,
  params?: {
    page?: number;
    limit?: number;
    search?: string;
    generationIndex?: number;
  },
) =>
  executeRequest<PaginatedResult<PersonItem>>(() =>
    apiClient.get(`/genealogies/${genealogyId}/persons`, { params }),
  );

export const getGenealogyPerson = (genealogyId: string, personId: string) =>
  executeRequest<PersonDetailItem>(() =>
    apiClient.get(`/genealogies/${genealogyId}/persons/${personId}`),
  );

export const addGenealogyPerson = (genealogyId: string, data: AddGenealogyMemberPayload) =>
  executeRequest<PersonItem>(() => apiClient.post(`/genealogies/${genealogyId}/persons`, data));

export const updateGenealogyPerson = (
  genealogyId: string,
  personId: string,
  data: UpdateGenealogyMemberPayload,
) =>
  executeRequest<PersonItem>(() =>
    apiClient.patch(`/genealogies/${genealogyId}/persons/${personId}`, data),
  );

export const removeGenealogyPerson = (genealogyId: string, personId: string) =>
  executeRequest(() => apiClient.delete(`/genealogies/${genealogyId}/persons/${personId}`));

// --- Marriages (admin direct management) ---
export const createMarriage = (genealogyId: string, data: CreateMarriagePayload) =>
  executeRequest(() => apiClient.post(`/genealogies/${genealogyId}/marriages`, data));

export const updateMarriage = (
  genealogyId: string,
  marriageId: string,
  data: UpdateMarriagePayload,
) =>
  executeRequest(() =>
    apiClient.patch(`/genealogies/${genealogyId}/marriages/${marriageId}`, data),
  );

export const deleteMarriage = (genealogyId: string, marriageId: string) =>
  executeRequest(() => apiClient.delete(`/genealogies/${genealogyId}/marriages/${marriageId}`));

// --- Parent-Child Relationships (admin direct management) ---
export const createParentChild = (genealogyId: string, data: CreateParentChildPayload) =>
  executeRequest(() => apiClient.post(`/genealogies/${genealogyId}/parent-child`, data));

export const updateParentChild = (
  genealogyId: string,
  relationshipId: string,
  data: UpdateParentChildPayload,
) =>
  executeRequest(() =>
    apiClient.patch(`/genealogies/${genealogyId}/parent-child/${relationshipId}`, data),
  );

export const deleteParentChild = (genealogyId: string, relationshipId: string) =>
  executeRequest(() =>
    apiClient.delete(`/genealogies/${genealogyId}/parent-child/${relationshipId}`),
  );

// --- Memberships & Join Requests ---
export const discoverGenealogies = (search?: string) =>
  executeRequest<DiscoverGenealogyItem[]>(() =>
    apiClient.get('/memberships/discover', { params: search ? { search } : undefined }),
  );

export const requestMembership = (data: { genealogyId: string; requestNote?: string }) =>
  executeRequest<GenealogyMembershipItem>(() => apiClient.post('/memberships/request', data));

export const cancelMyMembershipRequest = (membershipId: string) =>
  executeRequest(() => apiClient.delete(`/memberships/${membershipId}/cancel`));

export const listGenealogyMemberships = (
  genealogyId: string,
  params?: { status?: MembershipStatus },
) =>
  executeRequest<GenealogyMembershipItem[]>(() =>
    apiClient.get(`/memberships/genealogy/${genealogyId}`, { params }),
  );

export const approveMembership = (
  membershipId: string,
  data?: { reviewNote?: string; role?: MembershipRole },
) =>
  executeRequest<GenealogyMembershipItem>(() =>
    apiClient.post(`/memberships/${membershipId}/approve`, data ?? {}),
  );

export const rejectMembership = (membershipId: string, data?: { reviewNote?: string }) =>
  executeRequest<GenealogyMembershipItem>(() =>
    apiClient.post(`/memberships/${membershipId}/reject`, data ?? {}),
  );

export const updateMembership = (membershipId: string, data: { role?: MembershipRole }) =>
  executeRequest<GenealogyMembershipItem>(() =>
    apiClient.patch(`/memberships/${membershipId}`, data),
  );

export const removeMembership = (membershipId: string) =>
  executeRequest(() => apiClient.delete(`/memberships/${membershipId}`));

// --- Tree ---
export const getTraditionalTree = (
  genealogyId: string,
  params?: { maxDepth?: number; rootPersonId?: string },
) =>
  executeRequest<TraditionalTreeResponse>(() =>
    apiClient.get(`/tree/genealogy/${genealogyId}/traditional`, { params }),
  );

// --- Approvals ---
export const listApprovals = (params?: {
  page?: number;
  limit?: number;
  status?: string;
  mineOnly?: boolean;
  genealogyId?: string;
}) =>
  executeRequest<PaginatedResult<ApprovalRequestItem>>(() =>
    apiClient.get('/approvals', { params }),
  );

export const createApprovalRequest = (data: {
  reason?: string;
  entityId?: string;
  entityType: string;
  genealogyId?: string;
  actionType: ApprovalActionType;
  proposedData: Record<string, unknown>;
}) => executeRequest<ApprovalRequestItem>(() => apiClient.post('/approvals', data));

export const approveRequest = (id: string, note?: string) =>
  executeRequest(() => apiClient.post(`/approvals/${id}/approve`, { note }));

export const rejectRequest = (id: string, note?: string) =>
  executeRequest(() => apiClient.post(`/approvals/${id}/reject`, { note }));

export const cancelApprovalRequest = (id: string) =>
  executeRequest(() => apiClient.post(`/approvals/${id}/cancel`));

export const updateApprovalRequest = (
  id: string,
  data: { reason?: string; proposedData?: Record<string, unknown> },
) => executeRequest<ApprovalRequestItem>(() => apiClient.patch(`/approvals/${id}`, data));

export const deleteApprovalRequest = (id: string) =>
  executeRequest<{ id: string; deleted: boolean }>(() => apiClient.delete(`/approvals/${id}`));

// --- Content: Timeline, Events, Archive & Documents ---
export const listTimeline = (genealogyId: string, personId?: string) =>
  executeRequest<TimelineEventItem[]>(() =>
    apiClient.get(`/content/timeline/${genealogyId}`, {
      params: personId ? { personId } : undefined,
    }),
  );

export const createTimelineEvent = (data: {
  title: string;
  category?: string;
  dateText?: string;
  personId?: string;
  eventYear?: number;
  genealogyId: string;
  description?: string;
  calendar?: CalendarType;
}) => executeRequest<TimelineEventItem>(() => apiClient.post('/content/timeline', data));

export const updateTimelineEvent = (
  id: string,
  data: {
    title?: string;
    calendar?: CalendarType;
    category?: null | string;
    dateText?: null | string;
    eventYear?: null | number;
    description?: null | string;
  },
) => executeRequest<TimelineEventItem>(() => apiClient.patch(`/content/timeline/${id}`, data));

export const deleteTimelineEvent = (id: string) =>
  executeRequest<{ id: string; deleted: boolean }>(() =>
    apiClient.delete(`/content/timeline/${id}`),
  );

export const listEvents = (genealogyId: string) =>
  executeRequest<ClanEventItem[]>(() => apiClient.get(`/content/events/${genealogyId}`));

export const createEvent = (data: {
  title: string;
  type?: string;
  eventDay?: number;
  location?: string;
  eventMonth?: number;
  genealogyId: string;
  description?: string;
  isRecurring?: boolean;
  calendar?: CalendarType;
}) => executeRequest<ClanEventItem>(() => apiClient.post('/content/events', data));

export const updateEvent = (
  id: string,
  data: {
    type?: string;
    title?: string;
    isRecurring?: boolean;
    calendar?: CalendarType;
    eventDay?: null | number;
    location?: null | string;
    eventMonth?: null | number;
    description?: null | string;
  },
) => executeRequest<ClanEventItem>(() => apiClient.patch(`/content/events/${id}`, data));

export const deleteEvent = (id: string) =>
  executeRequest<{ id: string; deleted: boolean }>(() => apiClient.delete(`/content/events/${id}`));

export const rsvpEvent = (eventId: string, status: 'GOING' | 'MAYBE' | 'DECLINED') =>
  executeRequest(() => apiClient.post(`/content/events/${eventId}/rsvp`, { status }));

export const listAlbums = (genealogyId: string) =>
  executeRequest<AlbumItem[]>(() => apiClient.get(`/content/albums/${genealogyId}`));

export const createAlbum = (data: {
  title: string;
  genealogyId: string;
  description?: string;
  visibility?: MediaVisibility;
}) => executeRequest<AlbumItem>(() => apiClient.post('/content/albums', data));

export const updateAlbum = (
  id: string,
  data: {
    title?: string;
    description?: null | string;
    visibility?: MediaVisibility;
  },
) => executeRequest<AlbumItem>(() => apiClient.patch(`/content/albums/${id}`, data));

export const deleteAlbum = (id: string) =>
  executeRequest<{ id: string; deleted: boolean }>(() => apiClient.delete(`/content/albums/${id}`));

export const listMediaItems = (genealogyId: string, personId?: string) =>
  executeRequest<MediaItem[]>(() =>
    apiClient.get(`/content/media/genealogy/${genealogyId}`, {
      params: personId ? { personId } : undefined,
    }),
  );

export const createMediaItem = (data: {
  title: string;
  albumId?: string;
  mimeType: string;
  personId?: string;
  sizeBytes: number;
  storageKey: string;
  genealogyId: string;
  description?: string;
  isDocument?: boolean;
  visibility?: MediaVisibility;
}) => executeRequest<MediaItem>(() => apiClient.post('/content/media', data));

export const uploadMediaItem = (data: {
  file: File;
  title: string;
  albumId?: string;
  personId?: string;
  genealogyId: string;
  description?: string;
  isDocument?: boolean;
  visibility?: MediaVisibility;
}) => {
  const formData = new FormData();
  formData.append('file', data.file);
  formData.append('genealogyId', data.genealogyId);
  formData.append('title', data.title);
  if (data.albumId) formData.append('albumId', data.albumId);
  if (data.personId) formData.append('personId', data.personId);
  if (data.description) formData.append('description', data.description);
  if (data.visibility) formData.append('visibility', data.visibility);
  if (data.isDocument !== undefined) formData.append('isDocument', String(data.isDocument));

  return executeRequest<MediaItem>(() =>
    apiClient.post('/content/media/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  );
};

export const updateMediaItem = (
  id: string,
  data: {
    title?: string;
    isDocument?: boolean;
    albumId?: null | string;
    description?: null | string;
    visibility?: MediaVisibility;
  },
) => executeRequest<MediaItem>(() => apiClient.patch(`/content/media/${id}`, data));

export const deleteMediaItem = (id: string) =>
  executeRequest<{ id: string; deleted: boolean }>(() => apiClient.delete(`/content/media/${id}`));

export const createMediaSignedUrl = (mediaId: string) =>
  executeRequest<{ url: string; mediaId: string; mimeType: string; expiresAt: string }>(() =>
    apiClient.post(`/content/media/${mediaId}/signed-url`),
  );

export function buildSignedMediaUrl(relativePath: string): string {
  const base = (process.env.NEXT_PUBLIC_API_URL ?? '').replace(/\/+$/, '');
  const path = relativePath.startsWith('/') ? relativePath : `/${relativePath}`;
  return `${base}${path}`;
}
