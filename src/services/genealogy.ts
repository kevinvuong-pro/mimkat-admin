import type {
  Gender,
  DocumentItem,
  PersonDetail,
  PersonRecord,
  ProposalItem,
  ProposalType,
  GenealogyRole,
  MilestoneItem,
  MilestoneType,
  MarriageStatus,
  ProposalStatus,
  GenealogyDetail,
  ParentChildType,
  GenealogySummary,
  MembershipStatus,
  GenealogyGraphData,
  DocumentAccessLevel,
  DocumentCategoryItem,
  DiscoverGenealogyItem,
  GenealogyMembershipItem,
} from '@/types/genealogy';
import { apiClient } from '@/lib/api/api-client';
import type { PaginatedData } from '@/types/api/api-response';
import { executeRequest, executeBlobRequest } from '@/lib/api/error-handler';

// ---- Genealogies ----

export const listMyGenealogies = (params?: {
  page?: number;
  limit?: number;
  search?: string;
  role?: GenealogyRole;
}) =>
  executeRequest<PaginatedData<GenealogySummary>>(() => apiClient.get('/genealogies', { params }));

export const discoverGenealogies = (params?: { page?: number; limit?: number; search?: string }) =>
  executeRequest<PaginatedData<DiscoverGenealogyItem>>(() =>
    apiClient.get('/genealogies/discover', { params }),
  );

export const listMyJoinRequests = (params?: {
  page?: number;
  limit?: number;
  status?: MembershipStatus;
}) =>
  executeRequest<PaginatedData<GenealogyMembershipItem>>(() =>
    apiClient.get('/genealogies/my-requests', { params }),
  );

export const createGenealogy = (payload: {
  name: string;
  avatar?: null | string;
  isDiscoverable?: boolean;
  coverImage?: null | string;
  description?: null | string;
}) => executeRequest<GenealogySummary>(() => apiClient.post('/genealogies', payload));

export const getGenealogyById = (genealogyId: string) =>
  executeRequest<GenealogyDetail>(() =>
    apiClient.get(`/genealogies/${encodeURIComponent(genealogyId)}`),
  );

export const updateGenealogy = (
  genealogyId: string,
  payload: {
    name?: string;
    avatar?: null | string;
    expectedVersion?: number;
    isDiscoverable?: boolean;
    coverImage?: null | string;
    description?: null | string;
  },
) =>
  executeRequest<GenealogySummary>(() =>
    apiClient.patch(`/genealogies/${encodeURIComponent(genealogyId)}`, payload),
  );

export const deleteGenealogy = (genealogyId: string) =>
  executeRequest<{ deleted: boolean }>(() =>
    apiClient.delete(`/genealogies/${encodeURIComponent(genealogyId)}`),
  );

export const uploadPersonAvatar = (genealogyId: string, personId: string, file: File) => {
  const formData = new FormData();
  formData.append('file', file);
  return executeRequest<{ avatar: null | string }>(() =>
    apiClient.put(
      `/genealogies/${encodeURIComponent(genealogyId)}/persons/${encodeURIComponent(personId)}/avatar`,
      formData,
      { headers: { 'Content-Type': 'multipart/form-data' } },
    ),
  );
};

export const uploadProposalAvatar = (genealogyId: string, file: File) => {
  const formData = new FormData();
  formData.append('file', file);
  return executeRequest<{ avatar: null | string }>(() =>
    apiClient.post(
      `/genealogies/${encodeURIComponent(genealogyId)}/persons/avatar-upload`,
      formData,
      { headers: { 'Content-Type': 'multipart/form-data' } },
    ),
  );
};

export const uploadGenealogyAvatar = (genealogyId: string, file: File) => {
  const formData = new FormData();
  formData.append('file', file);
  return executeRequest<{ avatar: null | string }>(() =>
    apiClient.put(`/genealogies/${encodeURIComponent(genealogyId)}/avatar`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  );
};

export const transferOwnership = (genealogyId: string, newOwnerUserId: string) =>
  executeRequest<unknown>(() =>
    apiClient.post(`/genealogies/${encodeURIComponent(genealogyId)}/transfer-ownership`, {
      newOwnerUserId,
      confirmed: true,
    }),
  );

// ---- Join Requests & Memberships ----

export const requestJoinGenealogy = (genealogyId: string, message?: string) =>
  executeRequest<GenealogyMembershipItem>(() =>
    apiClient.post(`/genealogies/${encodeURIComponent(genealogyId)}/join-requests`, {
      message,
    }),
  );

export const cancelJoinRequest = (genealogyId: string) =>
  executeRequest<{ cancelled: boolean }>(() =>
    apiClient.delete(`/genealogies/${encodeURIComponent(genealogyId)}/join-requests/me`),
  );

export const listGenealogyMembers = (
  genealogyId: string,
  params?: {
    page?: number;
    limit?: number;
    search?: string;
    role?: GenealogyRole;
    status?: MembershipStatus;
  },
) =>
  executeRequest<PaginatedData<GenealogyMembershipItem>>(() =>
    apiClient.get(`/genealogies/${encodeURIComponent(genealogyId)}/members`, {
      params,
    }),
  );

export const leaveGenealogy = (genealogyId: string) =>
  executeRequest<{ left: boolean }>(() =>
    apiClient.delete(`/genealogies/${encodeURIComponent(genealogyId)}/members/me`),
  );

export const reviewJoinRequest = (
  genealogyId: string,
  membershipId: string,
  payload: {
    expectedVersion?: number;
    rejectionReason?: string;
    decision: 'APPROVED' | 'REJECTED';
  },
) =>
  executeRequest<GenealogyMembershipItem>(() =>
    apiClient.post(
      `/genealogies/${encodeURIComponent(genealogyId)}/members/${encodeURIComponent(membershipId)}/review`,
      payload,
    ),
  );

export const updateMemberRole = (genealogyId: string, membershipId: string, role: GenealogyRole) =>
  executeRequest<GenealogyMembershipItem>(() =>
    apiClient.put(
      `/genealogies/${encodeURIComponent(genealogyId)}/members/${encodeURIComponent(membershipId)}/role`,
      { role },
    ),
  );

export const revokeMember = (genealogyId: string, membershipId: string) =>
  executeRequest<GenealogyMembershipItem>(() =>
    apiClient.delete(
      `/genealogies/${encodeURIComponent(genealogyId)}/members/${encodeURIComponent(membershipId)}`,
    ),
  );

// ---- Graph & Persons ----

export const getGenealogyGraph = (
  genealogyId: string,
  params?: { depth?: number; limit?: number; focusPersonId?: string },
) =>
  executeRequest<GenealogyGraphData>(() =>
    apiClient.get(`/genealogies/${encodeURIComponent(genealogyId)}/graph`, {
      params,
    }),
  );

export const getLineageHighlight = (genealogyId: string, personId: string) =>
  executeRequest<{
    personId: string;
    ancestorIds: string[];
    descendantIds: string[];
  }>(() =>
    apiClient.get(
      `/genealogies/${encodeURIComponent(genealogyId)}/persons/${encodeURIComponent(personId)}/lineage`,
    ),
  );

export const listPersons = (
  genealogyId: string,
  params?: { page?: number; limit?: number; search?: string; isDeceased?: 'true' | 'false' },
) =>
  executeRequest<PaginatedData<PersonRecord>>(() =>
    apiClient.get(`/genealogies/${encodeURIComponent(genealogyId)}/persons`, {
      params,
    }),
  );

export const getPersonDetail = (genealogyId: string, personId: string) =>
  executeRequest<PersonDetail>(() =>
    apiClient.get(
      `/genealogies/${encodeURIComponent(genealogyId)}/persons/${encodeURIComponent(personId)}`,
    ),
  );

export interface PersonInput {
  gender?: Gender;
  fullName: string;
  isDeceased?: boolean;
  notes?: null | string;
  avatar?: null | string;
  birthIsLunar?: boolean;
  deathIsLunar?: boolean;
  birthDay?: null | number;
  deathDay?: null | number;
  expectedVersion?: number;
  biography?: null | string;
  birthYear?: null | number;
  deathYear?: null | number;
  birthMonth?: null | number;
  birthPlace?: null | string;
  deathMonth?: null | number;
  deathPlace?: null | string;
  birthLunarDay?: null | number;
  deathLunarDay?: null | number;
  birthLunarYear?: null | number;
  deathLunarYear?: null | number;
  birthLunarMonth?: null | number;
  deathLunarMonth?: null | number;
}

export const createPerson = (genealogyId: string, payload: PersonInput) =>
  executeRequest<PersonRecord>(() =>
    apiClient.post(`/genealogies/${encodeURIComponent(genealogyId)}/persons`, payload),
  );

export const updatePerson = (
  genealogyId: string,
  personId: string,
  payload: Partial<PersonInput>,
) =>
  executeRequest<PersonRecord>(() =>
    apiClient.patch(
      `/genealogies/${encodeURIComponent(genealogyId)}/persons/${encodeURIComponent(personId)}`,
      payload,
    ),
  );

export const deletePerson = (genealogyId: string, personId: string) =>
  executeRequest<{
    deleted: boolean;
    removedMarriageLinks: number;
    removedParentChildLinks: number;
  }>(() =>
    apiClient.delete(
      `/genealogies/${encodeURIComponent(genealogyId)}/persons/${encodeURIComponent(personId)}`,
    ),
  );

export const addParentChild = (
  genealogyId: string,
  payload: { childId: string; parentId: string; notes?: null | string; type?: ParentChildType },
) =>
  executeRequest<unknown>(() =>
    apiClient.post(
      `/genealogies/${encodeURIComponent(genealogyId)}/relationships/parent-child`,
      payload,
    ),
  );

export const removeParentChild = (genealogyId: string, relationshipId: string) =>
  executeRequest<{ removed: boolean }>(() =>
    apiClient.delete(
      `/genealogies/${encodeURIComponent(genealogyId)}/relationships/parent-child/${encodeURIComponent(relationshipId)}`,
    ),
  );

export interface MarriageInput {
  sortOrder?: number;
  endIsLunar?: boolean;
  notes?: null | string;
  spouseGender?: Gender;
  endDay?: null | number;
  startIsLunar?: boolean;
  endYear?: null | number;
  status?: MarriageStatus;
  endMonth?: null | number;
  expectedVersion?: number;
  startDay?: null | number;
  startYear?: null | number;
  spouseName?: null | string;
  startMonth?: null | number;
  spousePersonId?: null | string;
}

export const addMarriage = (genealogyId: string, payload: MarriageInput & { personId: string }) =>
  executeRequest<unknown>(() =>
    apiClient.post(`/genealogies/${encodeURIComponent(genealogyId)}/marriages`, payload),
  );

export const updateMarriage = (
  genealogyId: string,
  marriageId: string,
  payload: Partial<MarriageInput>,
) =>
  executeRequest<unknown>(() =>
    apiClient.patch(
      `/genealogies/${encodeURIComponent(genealogyId)}/marriages/${encodeURIComponent(marriageId)}`,
      payload,
    ),
  );

export const removeMarriage = (genealogyId: string, marriageId: string) =>
  executeRequest<{ removed: boolean }>(() =>
    apiClient.delete(
      `/genealogies/${encodeURIComponent(genealogyId)}/marriages/${encodeURIComponent(marriageId)}`,
    ),
  );

// ---- Proposals ----

export const listProposals = (
  genealogyId: string,
  params?: {
    page?: number;
    limit?: number;
    type?: ProposalType;
    status?: ProposalStatus;
    mineOnly?: 'true' | 'false' | boolean;
  },
) =>
  executeRequest<PaginatedData<ProposalItem>>(() =>
    apiClient.get(`/genealogies/${encodeURIComponent(genealogyId)}/proposals`, {
      params: {
        ...params,
        mineOnly:
          params?.mineOnly === true || params?.mineOnly === 'true'
            ? 'true'
            : params?.mineOnly === false || params?.mineOnly === 'false'
              ? 'false'
              : undefined,
      },
    }),
  );

export const submitProposal = (
  genealogyId: string,
  payload: {
    title?: string;
    reason?: string;
    type: ProposalType;
    baseVersion?: number;
    targetEntityId?: string;
    targetEntityType?: string;
    payload: Record<string, unknown>;
  },
) =>
  executeRequest<ProposalItem>(() =>
    apiClient.post(`/genealogies/${encodeURIComponent(genealogyId)}/proposals`, payload),
  );

export const cancelProposal = (genealogyId: string, proposalId: string) =>
  executeRequest<{ cancelled: boolean }>(() =>
    apiClient.delete(
      `/genealogies/${encodeURIComponent(genealogyId)}/proposals/${encodeURIComponent(proposalId)}`,
    ),
  );

export const reviewProposal = (
  genealogyId: string,
  proposalId: string,
  payload: {
    expectedVersion?: number;
    rejectionReason?: string;
    decision: 'APPROVED' | 'REJECTED';
  },
) =>
  executeRequest<ProposalItem>(() =>
    apiClient.post(
      `/genealogies/${encodeURIComponent(genealogyId)}/proposals/${encodeURIComponent(proposalId)}/review`,
      payload,
    ),
  );

// ---- Milestones ----

export const listMilestones = (
  genealogyId: string,
  params?: {
    page?: number;
    limit?: number;
    search?: string;
    personId?: string;
    type?: MilestoneType;
  },
) =>
  executeRequest<PaginatedData<MilestoneItem>>(() =>
    apiClient.get(`/genealogies/${encodeURIComponent(genealogyId)}/milestones`, {
      params,
    }),
  );

export interface MilestoneInput {
  title: string;
  isLunar?: boolean;
  type: MilestoneType;
  allPersons?: boolean;
  personIds?: string[];
  isRecurring?: boolean;
  eventDay?: null | number;
  lunarDay?: null | number;
  personId?: null | string;
  eventYear?: null | number;
  lunarYear?: null | number;
  eventMonth?: null | number;
  lunarMonth?: null | number;
  description?: null | string;
}

export const createMilestone = (genealogyId: string, payload: MilestoneInput) =>
  executeRequest<MilestoneItem>(() =>
    apiClient.post(`/genealogies/${encodeURIComponent(genealogyId)}/milestones`, payload),
  );

export const updateMilestone = (
  genealogyId: string,
  milestoneId: string,
  payload: Partial<MilestoneInput>,
) =>
  executeRequest<MilestoneItem>(() =>
    apiClient.patch(
      `/genealogies/${encodeURIComponent(genealogyId)}/milestones/${encodeURIComponent(milestoneId)}`,
      payload,
    ),
  );

export const deleteMilestone = (genealogyId: string, milestoneId: string) =>
  executeRequest<{ deleted: boolean }>(() =>
    apiClient.delete(
      `/genealogies/${encodeURIComponent(genealogyId)}/milestones/${encodeURIComponent(milestoneId)}`,
    ),
  );

// ---- Documents ----

export const listDocumentCategories = (genealogyId: string, includeArchived = false) =>
  executeRequest<DocumentCategoryItem[]>(() =>
    apiClient.get(`/genealogies/${encodeURIComponent(genealogyId)}/document-categories`, {
      params: includeArchived ? { includeArchived: 'true' } : undefined,
    }),
  );

export const createDocumentCategory = (
  genealogyId: string,
  payload: { name: string; sortOrder?: number; description?: null | string },
) =>
  executeRequest<DocumentCategoryItem>(() =>
    apiClient.post(`/genealogies/${encodeURIComponent(genealogyId)}/document-categories`, payload),
  );

export const updateDocumentCategory = (
  genealogyId: string,
  categoryId: string,
  payload: { name?: string; sortOrder?: number; isArchived?: boolean; description?: null | string },
) =>
  executeRequest<DocumentCategoryItem>(() =>
    apiClient.patch(
      `/genealogies/${encodeURIComponent(genealogyId)}/document-categories/${encodeURIComponent(categoryId)}`,
      payload,
    ),
  );

export const deleteDocumentCategory = (genealogyId: string, categoryId: string) =>
  executeRequest<{ deleted: boolean }>(() =>
    apiClient.delete(
      `/genealogies/${encodeURIComponent(genealogyId)}/document-categories/${encodeURIComponent(categoryId)}`,
    ),
  );

export const listDocuments = (
  genealogyId: string,
  params?: {
    page?: number;
    limit?: number;
    search?: string;
    personId?: string;
    categoryId?: string;
    milestoneId?: string;
  },
) =>
  executeRequest<PaginatedData<DocumentItem>>(() =>
    apiClient.get(`/genealogies/${encodeURIComponent(genealogyId)}/documents`, {
      params,
    }),
  );

export const uploadDocument = (genealogyId: string, formData: FormData) =>
  executeRequest<DocumentItem>(() =>
    apiClient.post(`/genealogies/${encodeURIComponent(genealogyId)}/documents`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  );

export const updateDocument = (
  genealogyId: string,
  documentId: string,
  payload: {
    name?: string;
    allPersons?: boolean;
    personIds?: string[];
    personId?: null | string;
    categoryId?: null | string;
    description?: null | string;
    milestoneId?: null | string;
    accessLevel?: DocumentAccessLevel;
  },
) =>
  executeRequest<DocumentItem>(() =>
    apiClient.patch(
      `/genealogies/${encodeURIComponent(genealogyId)}/documents/${encodeURIComponent(documentId)}`,
      payload,
    ),
  );

export const updateDocumentAccess = (
  genealogyId: string,
  documentId: string,
  accessLevel: DocumentAccessLevel,
) => updateDocument(genealogyId, documentId, { accessLevel });

export const deleteDocument = (genealogyId: string, documentId: string) =>
  executeRequest<{ deleted: boolean }>(() =>
    apiClient.delete(
      `/genealogies/${encodeURIComponent(genealogyId)}/documents/${encodeURIComponent(documentId)}`,
    ),
  );

export const downloadDocumentBlob = (
  genealogyId: string,
  documentId: string,
  inline = false,
): Promise<Blob> =>
  executeBlobRequest(
    () =>
      apiClient.get(
        `/genealogies/${encodeURIComponent(genealogyId)}/documents/${encodeURIComponent(documentId)}/download`,
        {
          responseType: 'blob',
          params: inline ? { inline: 'true' } : undefined,
        },
      ) as unknown as Promise<Blob>,
  );
