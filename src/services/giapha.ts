import type {
  Gender,
  AlbumItem,
  MediaItem,
  BranchItem,
  PersonItem,
  RegionCode,
  SiblingType,
  AuditLogItem,
  CalendarType,
  LivingStatus,
  MarriageItem,
  ClanEventItem,
  GenealogyItem,
  MarriageStatus,
  MediaVisibility,
  PaginatedResult,
  ParentChildType,
  TimelineEventItem,
  ApprovalActionType,
  ApprovalRequestItem,
  GenealogyMemberItem,
  GenealogyMemberRole,
  GenealogyPersonItem,
  GenealogyVisibility,
  KinshipCustomRuleItem,
  PersonIdentityLinkItem,
  KinshipResolutionResult,
  MaternalGenealogyTarget,
  TraditionalTreeResponse,
  GenealogyAccessGrantItem,
  CrossGenealogyAccessLevel,
  RelationshipGraphResponse,
  GenealogyRelationshipsResponse,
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
  defaultRuleSetId?: string;
  visibility?: GenealogyVisibility;
}) => executeRequest<GenealogyItem>(() => apiClient.post('/genealogies', data));

export const updateGenealogy = (
  id: string,
  data: {
    name?: string;
    surname?: string;
    description?: string;
    originPlace?: string;
    defaultRuleSetId?: string;
    visibility?: GenealogyVisibility;
  },
) => executeRequest<GenealogyItem>(() => apiClient.patch(`/genealogies/${id}`, data));

// --- Branches & Branch Access ---
export const listBranches = (genealogyId: string) =>
  executeRequest<BranchItem[]>(() => apiClient.get(`/genealogies/${genealogyId}/branches`));

export const createBranch = (
  genealogyId: string,
  data: {
    name: string;
    code?: string;
    orderIndex?: number;
    description?: string;
    headPersonId?: string;
    historyNotes?: string;
    parentBranchId?: string;
  },
) => executeRequest<BranchItem>(() => apiClient.post(`/genealogies/${genealogyId}/branches`, data));

export const updateBranch = (
  genealogyId: string,
  branchId: string,
  data: {
    code?: string;
    name?: string;
    orderIndex?: number;
    description?: string;
    headPersonId?: string;
    parentBranchId?: string;
  },
) =>
  executeRequest<BranchItem>(() =>
    apiClient.patch(`/genealogies/${genealogyId}/branches/${branchId}`, data),
  );

export const deleteBranch = (genealogyId: string, branchId: string) =>
  executeRequest(() => apiClient.delete(`/genealogies/${genealogyId}/branches/${branchId}`));

export const grantBranchAccess = (
  genealogyId: string,
  branchId: string,
  data: { email?: string; userId?: string; accessLevel: CrossGenealogyAccessLevel },
) =>
  executeRequest(() =>
    apiClient.post(`/genealogies/${genealogyId}/branches/${branchId}/access`, data),
  );

export const revokeBranchAccess = (genealogyId: string, branchId: string, userId: string) =>
  executeRequest(() =>
    apiClient.delete(`/genealogies/${genealogyId}/branches/${branchId}/access/${userId}`),
  );

// --- Genealogy Persons (Scoped Overlay) ---
export const listGenealogyPersons = (
  genealogyId: string,
  params?: {
    page?: number;
    limit?: number;
    search?: string;
    branchId?: string;
    generationIndex?: number;
  },
) =>
  executeRequest<PaginatedResult<GenealogyPersonItem>>(() =>
    apiClient.get(`/genealogies/${genealogyId}/persons`, { params }),
  );

export const upsertGenealogyPerson = (
  genealogyId: string,
  data: {
    notes?: string;
    personId: string;
    branchId?: string;
    localName?: string;
    branchRole?: string;
    isPatrilineal?: boolean;
    generationIndex?: number;
    birthOrderInFamily?: number;
    isPrimaryAncestor?: boolean;
    privacyLevel?: MediaVisibility;
  },
) =>
  executeRequest<GenealogyPersonItem>(() =>
    apiClient.post(`/genealogies/${genealogyId}/persons`, data),
  );

export const removeGenealogyPerson = (genealogyId: string, personId: string) =>
  executeRequest(() => apiClient.delete(`/genealogies/${genealogyId}/persons/${personId}`));

// --- Genealogy Members & Cross-Genealogy Access Grants ---
export const listGenealogyMembers = (genealogyId: string) =>
  executeRequest<GenealogyMemberItem[]>(() => apiClient.get(`/genealogies/${genealogyId}/members`));

export const upsertGenealogyMember = (
  genealogyId: string,
  data: { email?: string; userId?: string; role: GenealogyMemberRole },
) =>
  executeRequest<GenealogyMemberItem>(() =>
    apiClient.post(`/genealogies/${genealogyId}/members`, data),
  );

export const removeGenealogyMember = (genealogyId: string, userId: string) =>
  executeRequest(() => apiClient.delete(`/genealogies/${genealogyId}/members/${userId}`));

export const listGenealogyAccessGrants = (genealogyId: string) =>
  executeRequest<GenealogyAccessGrantItem[]>(() =>
    apiClient.get(`/genealogies/${genealogyId}/access-grants`),
  );

export const grantGenealogyAccess = (
  genealogyId: string,
  data: {
    email?: string;
    userId?: string;
    expiresAt?: string;
    relationNote?: string;
    accessLevel: CrossGenealogyAccessLevel;
  },
) =>
  executeRequest<GenealogyAccessGrantItem>(() =>
    apiClient.post(`/genealogies/${genealogyId}/access-grants`, data),
  );

export const revokeGenealogyAccess = (genealogyId: string, userId: string) =>
  executeRequest(() => apiClient.delete(`/genealogies/${genealogyId}/access-grants/${userId}`));

// --- Persons & Identity Links ---
export const listPersons = (params?: { page?: number; limit?: number; search?: string }) =>
  executeRequest<PaginatedResult<PersonItem>>(() => apiClient.get('/persons', { params }));

export const createPerson = (data: {
  notes?: string;
  gender?: Gender;
  fullName: string;
  hometown?: string;
  biography?: string;
  birthYear?: number;
  deathYear?: number;
  birthPlace?: string;
  commonName?: string;
  occupation?: string;
  burialPlace?: string;
  courtesyName?: string;
  birthDateText?: string;
  deathDateText?: string;
  historicalNotes?: string;
  livingStatus?: LivingStatus;
  birthCalendar?: CalendarType;
  deathCalendar?: CalendarType;
}) => executeRequest<PersonItem>(() => apiClient.post('/persons', data));

export const updatePerson = (id: string, data: Partial<Parameters<typeof createPerson>[0]>) =>
  executeRequest<PersonItem>(() => apiClient.patch(`/persons/${id}`, data));

export const deletePerson = (id: string, reason?: string) =>
  executeRequest(() =>
    apiClient.delete(`/persons/${id}`, { params: reason ? { reason } : undefined }),
  );

export const linkUserPerson = (
  personId: string,
  data: { notes?: string; userId: string; isPrimary?: boolean; linkType: 'SELF' | 'MANAGED' },
) => executeRequest(() => apiClient.post(`/persons/${personId}/link-user`, data));

export const listIdentityLinks = () =>
  executeRequest<PersonIdentityLinkItem[]>(() => apiClient.get('/persons/identity-links'));

export const proposeIdentityLink = (data: {
  reason?: string;
  genealogyId?: string;
  evidenceText?: string;
  sourcePersonId: string;
  targetPersonId: string;
}) => executeRequest<PersonIdentityLinkItem>(() => apiClient.post('/persons/identity-links', data));

export const getPerson = (id: string) =>
  executeRequest<
    PersonItem & {
      canEdit?: boolean;
      maternalTargets?: MaternalGenealogyTarget[];
      userLinks?: Array<{ id: string; userId: string; linkType: string; isPrimary: boolean }>;
      mediaItems?: Array<{
        id: string;
        mimeType: string;
        isDocument: boolean;
        title?: null | string;
        visibility: MediaVisibility;
      }>;
      genealogyProfiles?: Array<{
        id: string;
        genealogyId: string;
        branchRole?: null | string;
        generationIndex?: null | number;
        branch?: null | { id: string; name: string };
        genealogy?: { id: string; name: string; slug: string; surname?: null | string };
      }>;
      relationships?: {
        marriages: MarriageItem[];
        parents: Array<{
          id: string;
          relationType: ParentChildType;
          parent: { id: string; gender: Gender; fullName: string; birthYear?: null | number };
        }>;
        children: Array<{
          id: string;
          birthOrder?: null | number;
          relationType: ParentChildType;
          child: { id: string; gender: Gender; fullName: string; birthYear?: null | number };
        }>;
      };
    }
  >(() => apiClient.get(`/persons/${id}`));

// --- Relationships & Marriages ---
export const listGenealogyRelationships = (genealogyId: string) =>
  executeRequest<GenealogyRelationshipsResponse>(() =>
    apiClient.get(`/relationships/genealogy/${genealogyId}`),
  );

export const createParentChild = (data: {
  notes?: string;
  childId: string;
  source?: string;
  parentId: string;
  birthOrder?: number;
  genealogyId: string;
  marriageId?: string;
  relationType: ParentChildType;
}) => executeRequest(() => apiClient.post('/relationships/parent-child', data));

export const updateParentChild = (
  id: string,
  data: {
    notes?: string;
    source?: string;
    birthOrder?: null | number;
    marriageId?: null | string;
    relationType?: ParentChildType;
  },
) => executeRequest(() => apiClient.patch(`/relationships/parent-child/${id}`, data));

export const deleteParentChild = (id: string) =>
  executeRequest(() => apiClient.delete(`/relationships/parent-child/${id}`));

export const createMarriage = (data: {
  notes?: string;
  source?: string;
  endYear?: number;
  personAId: string;
  personBId: string;
  startYear?: number;
  genealogyId: string;
  startDateText?: string;
  marriageOrderA?: number;
  marriageOrderB?: number;
  status?: MarriageStatus;
}) => executeRequest<MarriageItem>(() => apiClient.post('/relationships/marriages', data));

export const updateMarriage = (
  id: string,
  data: {
    notes?: string;
    endYear?: number;
    startYear?: number;
    marriageOrderA?: number;
    marriageOrderB?: number;
    status?: MarriageStatus;
  },
) => executeRequest<MarriageItem>(() => apiClient.patch(`/relationships/marriages/${id}`, data));

export const deleteMarriage = (id: string) =>
  executeRequest(() => apiClient.delete(`/relationships/marriages/${id}`));

export const createSibling = (data: {
  notes?: string;
  source?: string;
  personAId: string;
  personBId: string;
  genealogyId: string;
  siblingType: SiblingType;
}) => executeRequest(() => apiClient.post('/relationships/siblings', data));

export const deleteSibling = (id: string) =>
  executeRequest(() => apiClient.delete(`/relationships/siblings/${id}`));

// --- Tree, Maternal Navigation & Relationship Graph ---
export const getTraditionalTree = (
  genealogyId: string,
  params?: { branchId?: string; maxDepth?: number; rootPersonId?: string },
) =>
  executeRequest<TraditionalTreeResponse>(() =>
    apiClient.get(`/tree/genealogy/${genealogyId}/traditional`, { params }),
  );

export const checkMaternalNavigation = (genealogyId: string, personId: string) =>
  executeRequest<MaternalGenealogyTarget>(() =>
    apiClient.get(`/tree/genealogy/${genealogyId}/maternal-navigation/${personId}`),
  );

export const listRelatedGenealogies = (genealogyId: string) =>
  executeRequest<MaternalGenealogyTarget[]>(() =>
    apiClient.get(`/tree/genealogy/${genealogyId}/related-genealogies`),
  );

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

// --- Kinship ---
export const resolveKinship = (data: {
  personAId: string;
  personBId: string;
  genealogyId?: string;
  regionCode?: RegionCode;
  includeCrossGenealogy?: boolean;
}) => executeRequest<KinshipResolutionResult>(() => apiClient.post('/kinship/resolve', data));

export const listKinshipRuleSets = () =>
  executeRequest<{
    ruleSets: Array<{ id: string; code: string; name: string; scope: string }>;
    builtInRegionalProfiles: Array<{ code: string; name: string; region: string }>;
  }>(() => apiClient.get('/kinship/rulesets'));

export const listGenealogyKinshipRules = (genealogyId: string) =>
  executeRequest<KinshipCustomRuleItem[]>(() =>
    apiClient.get(`/kinship/genealogy/${genealogyId}/rules`),
  );

export const upsertGenealogyKinshipRule = (
  genealogyId: string,
  data: {
    ruleKey: string;
    callSelf: string;
    callTarget: string;
    relationLabel: string;
    reverseCallSelf: string;
    reverseCallTarget: string;
    reverseRelationLabel: string;
  },
) =>
  executeRequest<KinshipCustomRuleItem>(() =>
    apiClient.post(`/kinship/genealogy/${genealogyId}/rules`, data),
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
  branchId?: string;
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

// --- Audit Logs ---
export const listAuditLogs = (params?: {
  page?: number;
  limit?: number;
  entityType?: string;
  genealogyId?: string;
}) => executeRequest<PaginatedResult<AuditLogItem>>(() => apiClient.get('/audit-logs', { params }));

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

export const listEvents = (genealogyId: string) =>
  executeRequest<ClanEventItem[]>(() => apiClient.get(`/content/events/${genealogyId}`));

export const createEvent = (data: {
  title: string;
  type?: string;
  branchId?: string;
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

export const listAlbums = (genealogyId: string) =>
  executeRequest<AlbumItem[]>(() => apiClient.get(`/content/albums/${genealogyId}`));

export const createAlbum = (data: {
  title: string;
  genealogyId: string;
  description?: string;
  visibility?: MediaVisibility;
}) => executeRequest<AlbumItem>(() => apiClient.post('/content/albums', data));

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

export const createMediaSignedUrl = (mediaId: string) =>
  executeRequest<{ url: string; mediaId: string; mimeType: string; expiresAt: string }>(() =>
    apiClient.post(`/content/media/${mediaId}/signed-url`),
  );

export function buildSignedMediaUrl(relativePath: string): string {
  const base = (process.env.NEXT_PUBLIC_API_URL ?? '').replace(/\/+$/, '');
  const path = relativePath.startsWith('/') ? relativePath : `/${relativePath}`;
  return `${base}${path}`;
}
