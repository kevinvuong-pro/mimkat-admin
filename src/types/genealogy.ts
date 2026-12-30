import type { AuditLogItem } from '@/types/api/audit';
import type { PaginatedData } from '@/types/api/api-response';

export type { AuditLogItem };
export type PaginatedResult<T> = PaginatedData<T>;

export type DatePrecision = 'DAY' | 'YEAR' | 'MONTH' | 'UNKNOWN';
export type Gender = 'MALE' | 'OTHER' | 'FEMALE' | 'UNKNOWN';
export type GenealogyRole = 'ADMIN' | 'OWNER' | 'MEMBER';
export type MembershipStatus = 'PENDING' | 'REVOKED' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
export type ParentChildType = 'STEP' | 'OTHER' | 'FOSTER' | 'ADOPTED' | 'BIOLOGICAL';
export type MarriageStatus = 'ENDED' | 'CURRENT' | 'WIDOWED' | 'DIVORCED' | 'SEPARATED';
export type ProposalType =
  | 'ADD_SPOUSE'
  | 'CREATE_PERSON'
  | 'REMOVE_SPOUSE'
  | 'UPDATE_PERSON'
  | 'UPDATE_SPOUSE'
  | 'ADD_CHILD_RELATIONSHIP'
  | 'ADD_PARENT_RELATIONSHIP'
  | 'REMOVE_CHILD_RELATIONSHIP'
  | 'REMOVE_PARENT_RELATIONSHIP';
export type ProposalStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
export type MilestoneType =
  | 'DEATH'
  | 'OTHER'
  | 'REUNION'
  | 'WEDDING'
  | 'BIRTHDAY'
  | 'ACHIEVEMENT'
  | 'HISTORICAL_EVENT'
  | 'DEATH_ANNIVERSARY';
export type DocumentAccessLevel = 'ADMINS_ONLY' | 'ALL_MEMBERS';

export interface SimpleUser {
  id: string;
  email?: string;
  avatar?: null | string;
  fullName: null | string;
  username: null | string;
}

export interface GenealogySummary {
  id: string;
  name: string;
  version: number;
  createdAt: string;
  owner: SimpleUser;
  updatedAt: string;
  membersCount: number;
  personsCount: number;
  avatar: null | string;
  myRole: GenealogyRole;
  isDiscoverable: boolean;
  coverImage: null | string;
  description: null | string;
}

export interface GenealogyDetail {
  id: string;
  name: string;
  version: number;
  createdAt: string;
  owner: SimpleUser;
  updatedAt: string;
  avatar: null | string;
  myRole: GenealogyRole;
  isDiscoverable: boolean;
  coverImage: null | string;
  description: null | string;
  counts: {
    members: number;
    persons: number;
    documents: number;
    milestones: number;
    pendingMembers: number;
    pendingProposals: number;
  };
}

export interface DiscoverGenealogyItem {
  id: string;
  name: string;
  createdAt: string;
  owner: SimpleUser;
  avatar: null | string;
  description: null | string;
  myMembership: null | {
    id: string;
    role: GenealogyRole;
    status: MembershipStatus;
  };
}

export interface GenealogyMembershipItem {
  id: string;
  userId: string;
  version: number;
  createdAt: string;
  updatedAt: string;
  user?: SimpleUser;
  genealogyId: string;
  role: GenealogyRole;
  message: null | string;
  status: MembershipStatus;
  reviewedAt: null | string;
  rejectionReason: null | string;
  reviewedBy?: null | SimpleUser;
  genealogy?: {
    id: string;
    name: string;
    owner: SimpleUser;
    avatar: null | string;
    description: null | string;
  };
}

export interface PersonRecord {
  id: string;
  gender: Gender;
  version: number;
  fullName: string;
  createdAt: string;
  updatedAt: string;
  age: null | number;
  genealogyId: string;
  isDeceased: boolean;
  notes: null | string;
  avatar: null | string;
  birthIsLunar: boolean;
  deathIsLunar: boolean;
  birthDay: null | number;
  deathDay: null | number;
  biography: null | string;
  birthYear: null | number;
  deathYear: null | number;
  birthMonth: null | number;
  birthPlace: null | string;
  deathMonth: null | number;
  deathPlace: null | string;
  birthLunarDay?: null | number;
  deathLunarDay?: null | number;
  birthLunarYear?: null | number;
  deathLunarYear?: null | number;
  birthLunarMonth?: null | number;
  deathLunarMonth?: null | number;
  birthDatePrecision: DatePrecision;
  deathDatePrecision: DatePrecision;
}

export interface ExternalSpouseSummary {
  id: string;
  spouseGender: Gender;
  status: MarriageStatus;
  spouseName: null | string;
}

export interface GraphPersonNode extends PersonRecord {
  isRoot: boolean;
  childCount: number;
  parentCount: number;
  spouseCount: number;
  externalSpouses: ExternalSpouseSummary[];
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  type?: ParentChildType;
  endYear?: null | number;
  relationshipId?: string;
  status?: MarriageStatus;
  startYear?: null | number;
  kind: 'MARRIAGE' | 'PARENT_CHILD';
}

export interface GenealogyGraphData {
  roots: string[];
  hasMore: boolean;
  edges: GraphEdge[];
  totalPersons: number;
  nodes: GraphPersonNode[];
}

export interface MarriageItem {
  id: string;
  version: number;
  sortOrder: number;
  endIsLunar: boolean;
  notes: null | string;
  spouseGender: Gender;
  endDay: null | number;
  startIsLunar: boolean;
  endYear: null | number;
  status: MarriageStatus;
  endMonth: null | number;
  startDay: null | number;
  startYear: null | number;
  spouseName: null | string;
  startMonth: null | number;
  spouseAvatar?: null | string;
  spousePersonId: null | string;
  endDatePrecision: DatePrecision;
  direction: 'inverse' | 'primary';
  startDatePrecision: DatePrecision;
}

export interface PersonDetail extends PersonRecord {
  history: AuditLogItem[];
  spouses: MarriageItem[];
  documents: DocumentItem[];
  milestones: MilestoneItem[];
  pendingProposals: ProposalItem[];
  association: null | { user: SimpleUser; confirmedAt: string };
  parents: {
    notes: null | string;
    person: PersonRecord;
    type: ParentChildType;
    relationshipId: string;
  }[];
  children: {
    notes: null | string;
    person: PersonRecord;
    type: ParentChildType;
    relationshipId: string;
  }[];
}

export interface ProposalHistoryItem {
  id: string;
  action: string;
  createdAt: string;
  note: null | string;
  actor: null | SimpleUser;
}

export interface ProposalItem {
  id: string;
  version: number;
  createdAt: string;
  updatedAt: string;
  type: ProposalType;
  genealogyId: string;
  title: null | string;
  reason: null | string;
  submittedById: string;
  status: ProposalStatus;
  submittedBy?: SimpleUser;
  reviewedAt: null | string;
  reviewerId: null | string;
  baseVersion: null | number;
  reviewer?: null | SimpleUser;
  targetEntityId: null | string;
  appliedEntityId: null | string;
  rejectionReason: null | string;
  targetEntityType: null | string;
  payload: Record<string, unknown>;
  histories?: ProposalHistoryItem[];
  beforeSnapshot: null | Record<string, unknown>;
}

export interface MilestoneItem {
  id: string;
  title: string;
  isLunar: boolean;
  createdAt: string;
  updatedAt: string;
  genealogyId: string;
  type: MilestoneType;
  allPersons?: boolean;
  isRecurring: boolean;
  eventDay: null | number;
  personId: null | string;
  eventYear: null | number;
  lunarDay?: null | number;
  eventMonth: null | number;
  lunarYear?: null | number;
  description: null | string;
  lunarMonth?: null | number;
  datePrecision: DatePrecision;
  createdBy?: null | SimpleUser;
  persons?: { id: string; fullName: string; avatar: null | string }[];
  person?: null | { id: string; fullName: string; avatar: null | string };
}

export interface DocumentCategoryItem {
  id: string;
  name: string;
  sortOrder: number;
  genealogyId: string;
  isArchived: boolean;
  description: null | string;
  _count?: { documents: number };
}

export interface DocumentItem {
  id: string;
  name: string;
  fileSize: number;
  mimeType: string;
  createdAt: string;
  updatedAt?: string;
  genealogyId: string;
  allPersons?: boolean;
  originalFileName: string;
  description: null | string;
  uploadedBy?: null | SimpleUser;
  accessLevel: DocumentAccessLevel;
  persons?: { id: string; fullName: string }[];
  category?: null | { id: string; name: string };
  milestone?: null | { id: string; title: string };
  person?: null | { id: string; fullName: string };
}
