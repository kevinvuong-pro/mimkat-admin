import type {
  Gender,
  AlbumItem,
  PersonItem,
  RegionCode,
  AuditLogItem,
  CalendarType,
  LivingStatus,
  NewsPostItem,
  ClanEventItem,
  GenealogyItem,
  PaginatedResult,
  TimelineEventItem,
  ApprovalRequestItem,
  GenealogyVisibility,
  KinshipResolutionResult,
  TraditionalTreeResponse,
  RelationshipGraphResponse,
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
  slug: string;
  surname?: string;
  description?: string;
  originPlace?: string;
  visibility?: GenealogyVisibility;
}) => executeRequest<GenealogyItem>(() => apiClient.post('/genealogies', data));

export const createBranch = (
  genealogyId: string,
  data: { name: string; code?: string; description?: string },
) => executeRequest(() => apiClient.post(`/genealogies/${genealogyId}/branches`, data));

// --- Persons ---
export const listPersons = (params?: { page?: number; limit?: number; search?: string }) =>
  executeRequest<PaginatedResult<PersonItem>>(() => apiClient.get('/persons', { params }));

export const createPerson = (data: {
  gender?: Gender;
  fullName: string;
  hometown?: string;
  biography?: string;
  birthYear?: number;
  deathYear?: number;
  commonName?: string;
  occupation?: string;
  birthDateText?: string;
  livingStatus?: LivingStatus;
  birthCalendar?: CalendarType;
}) => executeRequest<PersonItem>(() => apiClient.post('/persons', data));

// --- Tree ---
export const getTraditionalTree = (
  genealogyId: string,
  params?: { branchId?: string; maxDepth?: number },
) =>
  executeRequest<TraditionalTreeResponse>(() =>
    apiClient.get(`/tree/genealogy/${genealogyId}/traditional`, { params }),
  );

// --- Kinship ---
export const resolveKinship = (data: {
  personAId: string;
  personBId: string;
  genealogyId?: string;
  regionCode?: RegionCode;
  includeCrossGenealogy?: boolean;
}) => executeRequest<KinshipResolutionResult>(() => apiClient.post('/kinship/resolve', data));

// --- Approvals ---
export const listApprovals = (params?: { page?: number; limit?: number; status?: string }) =>
  executeRequest<PaginatedResult<ApprovalRequestItem>>(() =>
    apiClient.get('/approvals', { params }),
  );

export const approveRequest = (id: string, note?: string) =>
  executeRequest(() => apiClient.post(`/approvals/${id}/approve`, { note }));

export const rejectRequest = (id: string, note?: string) =>
  executeRequest(() => apiClient.post(`/approvals/${id}/reject`, { note }));

// --- Audit Logs ---
export const listAuditLogs = (params?: {
  page?: number;
  limit?: number;
  entityType?: string;
  genealogyId?: string;
}) => executeRequest<PaginatedResult<AuditLogItem>>(() => apiClient.get('/audit-logs', { params }));

// --- Person detail & Relationship Graph ---
export const getPerson = (id: string) =>
  executeRequest<
    PersonItem & {
      genealogyProfiles?: Array<{
        id: string;
        genealogyId: string;
        branchRole?: null | string;
        generationIndex?: null | number;
        branch?: null | { id: string; name: string };
        genealogy?: { id: string; name: string; slug: string };
      }>;
    }
  >(() => apiClient.get(`/persons/${id}`));

export const getRelationshipGraph = (
  personId: string,
  params?: {
    depth?: number;
    genealogyId?: string;
    relationKinds?: string;
    includeCrossGenealogy?: boolean;
  },
) =>
  executeRequest<RelationshipGraphResponse>(() =>
    apiClient.get(`/tree/graph/${personId}`, { params }),
  );

// --- Content: Timeline, Events, Community, Archive ---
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
  eventYear?: number;
  genealogyId: string;
  description?: string;
  calendar?: CalendarType;
}) => executeRequest<TimelineEventItem>(() => apiClient.post('/content/timeline', data));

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

export const rsvpEvent = (eventId: string, status: 'GOING' | 'MAYBE' | 'DECLINED') =>
  executeRequest(() => apiClient.post(`/content/events/${eventId}/rsvp`, { status }));

export const listNews = (genealogyId: string, params?: { page?: number; limit?: number }) =>
  executeRequest<PaginatedResult<NewsPostItem>>(() =>
    apiClient.get(`/content/news/${genealogyId}`, { params }),
  );

export const createNewsPost = (data: { title: string; content: string; genealogyId: string }) =>
  executeRequest<NewsPostItem>(() => apiClient.post('/content/news', data));

export const listAlbums = (genealogyId: string) =>
  executeRequest<AlbumItem[]>(() => apiClient.get(`/content/albums/${genealogyId}`));

export const createAlbum = (data: { title: string; genealogyId: string; description?: string }) =>
  executeRequest<AlbumItem>(() => apiClient.post('/content/albums', data));
