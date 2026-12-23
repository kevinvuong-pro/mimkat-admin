export type Gender = 'MALE' | 'OTHER' | 'FEMALE' | 'UNKNOWN';
export type LivingStatus = 'ALIVE' | 'UNKNOWN' | 'DECEASED';
export type CalendarType = 'LUNAR' | 'SOLAR';
export type DatePrecision =
  | 'YEAR'
  | 'AFTER'
  | 'EXACT'
  | 'MONTH'
  | 'RANGE'
  | 'BEFORE'
  | 'UNKNOWN'
  | 'APPROXIMATE';
export type VerificationStatus = 'UNKNOWN' | 'INFERRED' | 'POSSIBLE' | 'CONFIRMED' | 'CONFLICTED';
export type GenealogyVisibility = 'PUBLIC' | 'PRIVATE' | 'UNLISTED';
export type RegionCode = 'vi-north' | 'vi-south' | 'vi-central';

export interface PaginatedResult<T> {
  items: T[];
  meta: {
    page: number;
    total: number;
    perPage: number;
    totalPages: number;
  };
}

export interface PersonItem {
  id: string;
  gender: Gender;
  fullName: string;
  birthDay?: null | number;
  hometown?: null | string;
  avatarUrl?: null | string;
  biography?: null | string;
  birthYear?: null | number;
  deathYear?: null | number;
  birthMonth?: null | number;
  commonName?: null | string;
  livingStatus: LivingStatus;
  occupation?: null | string;
  birthCalendar?: CalendarType;
  courtesyName?: null | string;
  deathCalendar?: CalendarType;
  birthDateText?: null | string;
  deathDateText?: null | string;
  birthDatePrecision?: DatePrecision;
  deathDatePrecision?: DatePrecision;
  verificationStatus: VerificationStatus;
}

export interface BranchItem {
  id: string;
  name: string;
  orderIndex: number;
  genealogyId: string;
  code?: null | string;
  description?: null | string;
  _count?: { persons: number };
  parentBranchId?: null | string;
}

export interface GenealogyItem {
  id: string;
  name: string;
  slug: string;
  accessLevel?: string;
  branches?: BranchItem[];
  surname?: null | string;
  description?: null | string;
  originPlace?: null | string;
  visibility: GenealogyVisibility;
  defaultRuleSet?: null | { id: string; code: string; name: string; scope: string };
  _count?: {
    members?: number;
    persons?: number;
    branches?: number;
    marriages?: number;
    parentChildren?: number;
  };
}

export interface TreeSpouseView {
  gender: Gender;
  fullName: string;
  personId: string;
  marriageId: string;
  livingStatus: string;
  childrenIds: string[];
  marriageStatus: string;
  birthYear: null | number;
  deathYear: null | number;
  commonName: null | string;
  marriageOrder: null | number;
}

export interface TraditionalTreeNode {
  gender: Gender;
  fullName: string;
  personId: string;
  livingStatus: string;
  branchId: null | string;
  avatarUrl: null | string;
  birthYear: null | number;
  deathYear: null | number;
  branchName: null | string;
  branchRole: null | string;
  commonName: null | string;
  spouses: TreeSpouseView[];
  verificationStatus: string;
  generationIndex: null | number;
  children: TraditionalTreeNode[];
  unassignedChildrenCount: number;
  isLeafInTraditionalView: boolean;
  birthOrderInFamily: null | number;
}

export interface TraditionalTreeResponse {
  mode: string;
  genealogyId: string;
  totalPersons: number;
  roots: TraditionalTreeNode[];
}

export interface KinshipResolutionResult {
  aCallsB: string;
  bCallsA: string;
  ruleKey: string;
  aSelfToB: string;
  bSelfToA: string;
  pathText: string;
  personAId: string;
  personBId: string;
  ruleSource: string;
  explanation: string;
  lineageSide: string;
  relationAOfB: string;
  relationBOfA: string;
  missingData: string[];
  generationDelta: number;
  genealogiesUsed: string[];
  isCrossGenealogy: boolean;
  candidatePathCount: number;
  confidence: VerificationStatus;
  intermediatePersonIds: string[];
  seniorityA: 'EQUAL' | 'LOWER' | 'HIGHER' | 'UNKNOWN';
  seniorityB: 'EQUAL' | 'LOWER' | 'HIGHER' | 'UNKNOWN';
  possibleAlternatives: Array<{
    reason: string;
    aCallsB: string;
    bCallsA: string;
    relationLabel: string;
  }>;
}

export interface ApprovalRequestItem {
  id: string;
  createdAt: string;
  actionType: string;
  entityType: string;
  reason?: null | string;
  entityId?: null | string;
  genealogyId?: null | string;
  proposedData: Record<string, unknown>;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
  requester?: { id: string; email: string; fullName?: null | string };
  reviewer?: null | { id: string; email: string; fullName?: null | string };
}

export interface AuditLogItem {
  id: string;
  action: string;
  entityId: string;
  createdAt: string;
  entityType: string;
  reason?: null | string;
  source?: null | string;
  genealogyId?: null | string;
  actor?: null | { id: string; email: string; fullName?: null | string };
  approver?: null | { id: string; email: string; fullName?: null | string };
}

export interface GraphNodeItem {
  id: string;
  gender: Gender;
  fullName: string;
  livingStatus: string;
  avatarUrl?: null | string;
  birthYear?: null | number;
  deathYear?: null | number;
  commonName?: null | string;
  verificationStatus: string;
}

export interface GraphEdgeItem {
  id: string;
  kind: string;
  label: string;
  source: string;
  status: string;
  target: string;
  genealogyId: string;
}

export interface RelationshipGraphResponse {
  centerPersonId: string;
  edges: GraphEdgeItem[];
  nodes: GraphNodeItem[];
}

export interface TimelineEventItem {
  id: string;
  title: string;
  genealogyId: string;
  calendar: CalendarType;
  category?: null | string;
  dateText?: null | string;
  eventDay?: null | number;
  personId?: null | string;
  eventYear?: null | number;
  eventMonth?: null | number;
  description?: null | string;
}

export interface ClanEventItem {
  id: string;
  type: string;
  title: string;
  genealogyId: string;
  isRecurring: boolean;
  calendar: CalendarType;
  eventDay?: null | number;
  location?: null | string;
  startsAt?: null | string;
  eventYear?: null | number;
  eventMonth?: null | number;
  description?: null | string;
  _count?: { participants: number };
}

export interface NewsPostItem {
  id: string;
  title: string;
  content: string;
  createdAt: string;
  isPinned: boolean;
  genealogyId: string;
  _count?: { comments: number };
  author?: null | { id: string; avatar?: null | string; fullName?: null | string };
}

export interface AlbumItem {
  id: string;
  title: string;
  createdAt: string;
  visibility: string;
  genealogyId: string;
  _count?: { media: number };
  description?: null | string;
}
