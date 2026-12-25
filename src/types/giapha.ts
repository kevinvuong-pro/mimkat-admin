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
export type GenealogyMemberRole = 'GUEST' | 'MEMBER' | 'BRANCH_ADMIN' | 'GENEALOGY_ADMIN';
export type CrossGenealogyAccessLevel = 'VIEW' | 'ADMIN' | 'EDITOR' | 'PROPOSE';
export type EffectiveAccessLevel = 'NONE' | 'VIEW' | 'ADMIN' | 'EDITOR' | 'PROPOSE';
export type MediaVisibility = 'BRANCH' | 'PUBLIC' | 'PRIVATE' | 'GENEALOGY' | 'ADMIN_ONLY';
export type ParentChildType =
  | 'OTHER'
  | 'STEP_FATHER'
  | 'STEP_MOTHER'
  | 'UNKNOWN_PARENT'
  | 'ADOPTIVE_FATHER'
  | 'ADOPTIVE_MOTHER'
  | 'BIOLOGICAL_FATHER'
  | 'BIOLOGICAL_MOTHER';
export type MarriageStatus = 'ENDED' | 'CURRENT' | 'UNKNOWN' | 'WIDOWED';
export type SiblingType = 'FULL' | 'UNKNOWN' | 'ADOPTIVE' | 'MATERNAL_HALF' | 'PATERNAL_HALF';
export type ApprovalActionType =
  | 'CREATE'
  | 'DELETE'
  | 'UPDATE'
  | 'ADD_MEMBER'
  | 'MOVE_BRANCH'
  | 'LINK_IDENTITY'
  | 'REMOVE_MEMBER'
  | 'CHANGE_GENERATION';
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

export interface MaternalGenealogyTarget {
  slug: string;
  genealogyId: string;
  connectorName: string;
  genealogyName: string;
  surname: null | string;
  connectorPersonId: string;
  visibility: GenealogyVisibility;
  accessLevel: Exclude<EffectiveAccessLevel, 'NONE'>;
}

export interface PersonItem {
  id: string;
  gender: Gender;
  fullName: string;
  notes?: null | string;
  birthDay?: null | number;
  deathDay?: null | number;
  hometown?: null | string;
  avatarUrl?: null | string;
  biography?: null | string;
  birthYear?: null | number;
  deathYear?: null | number;
  birthMonth?: null | number;
  birthPlace?: null | string;
  commonName?: null | string;
  deathMonth?: null | number;
  livingStatus: LivingStatus;
  occupation?: null | string;
  burialPlace?: null | string;
  birthCalendar?: CalendarType;
  courtesyName?: null | string;
  deathCalendar?: CalendarType;
  birthDateText?: null | string;
  deathDateText?: null | string;
  historicalNotes?: null | string;
  birthDatePrecision?: DatePrecision;
  deathDatePrecision?: DatePrecision;
  verificationStatus: VerificationStatus;
}

export interface BranchAccessGrantItem {
  id: string;
  userId: string;
  branchId: string;
  accessLevel: CrossGenealogyAccessLevel;
  user?: { id: string; email: string; fullName?: null | string; username?: null | string };
}

export interface BranchItem {
  id: string;
  name: string;
  orderIndex: number;
  genealogyId: string;
  code?: null | string;
  description?: null | string;
  _count?: { persons: number };
  headPersonId?: null | string;
  historyNotes?: null | string;
  parentBranchId?: null | string;
  accessGrants?: BranchAccessGrantItem[];
  headPerson?: null | { id: string; fullName: string; commonName?: null | string };
}

export interface GenealogyItem {
  id: string;
  name: string;
  slug: string;
  branches?: BranchItem[];
  isSystemAdmin?: boolean;
  surname?: null | string;
  description?: null | string;
  originPlace?: null | string;
  editableBranchIds?: string[];
  visibility: GenealogyVisibility;
  accessLevel?: EffectiveAccessLevel;
  memberRole?: null | GenealogyMemberRole;
  defaultRuleSet?: null | { id: string; code: string; name: string; scope: string };
  _count?: {
    members?: number;
    persons?: number;
    branches?: number;
    marriages?: number;
    parentChildren?: number;
  };
}

export interface GenealogyPersonItem {
  id: string;
  personId: string;
  person: PersonItem;
  genealogyId: string;
  notes?: null | string;
  isPatrilineal: boolean;
  branchId?: null | string;
  localName?: null | string;
  branchRole?: null | string;
  isPrimaryAncestor: boolean;
  privacyLevel: MediaVisibility;
  generationIndex?: null | number;
  birthOrderInFamily?: null | number;
  verificationStatus: VerificationStatus;
  branch?: null | { id: string; name: string; code?: null | string };
}

export interface GenealogyMemberItem {
  id: string;
  userId: string;
  joinedAt: string;
  genealogyId: string;
  role: 'EDITOR' | GenealogyMemberRole;
  user: {
    id: string;
    email: string;
    avatar?: null | string;
    fullName?: null | string;
    username?: null | string;
  };
}

export interface GenealogyAccessGrantItem {
  id: string;
  userId: string;
  genealogyId: string;
  expiresAt?: null | string;
  relationNote?: null | string;
  accessLevel: CrossGenealogyAccessLevel;
  user: {
    id: string;
    email: string;
    avatar?: null | string;
    fullName?: null | string;
    username?: null | string;
  };
}

export interface ParentChildEdgeItem {
  id: string;
  childId: string;
  parentId: string;
  genealogyId: string;
  notes?: null | string;
  source?: null | string;
  birthOrder?: null | number;
  marriageId?: null | string;
  status: VerificationStatus;
  relationType: ParentChildType;
  child: { id: string; gender: Gender; fullName: string };
  parent: { id: string; gender: Gender; fullName: string };
}

export interface MarriageItem {
  id: string;
  personAId: string;
  personBId: string;
  genealogyId: string;
  notes?: null | string;
  source?: null | string;
  status: MarriageStatus;
  endYear?: null | number;
  startYear?: null | number;
  startDateText?: null | string;
  marriageOrderA?: null | number;
  marriageOrderB?: null | number;
  verificationStatus: VerificationStatus;
  personA: { id: string; gender: Gender; fullName: string };
  personB: { id: string; gender: Gender; fullName: string };
  children?: Array<{
    id: string;
    childId: string;
    birthOrder?: null | number;
    child: { id: string; fullName: string };
  }>;
}

export interface SiblingEdgeItem {
  id: string;
  personAId: string;
  personBId: string;
  genealogyId: string;
  notes?: null | string;
  source?: null | string;
  siblingType: SiblingType;
  status: VerificationStatus;
  personA: { id: string; gender: Gender; fullName: string };
  personB: { id: string; gender: Gender; fullName: string };
}

export interface GenealogyRelationshipsResponse {
  marriages: MarriageItem[];
  siblings: SiblingEdgeItem[];
  parentChildren: ParentChildEdgeItem[];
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
  maternalGenealogy: null | MaternalGenealogyTarget;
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
  motherName: null | string;
  spouses: TreeSpouseView[];
  verificationStatus: string;
  recordedChildrenCount: number;
  generationIndex: null | number;
  children: TraditionalTreeNode[];
  parentMarriageId: null | string;
  unassignedChildrenCount: number;
  isLeafInTraditionalView: boolean;
  birthOrderInFamily: null | number;
  maternalGenealogy: null | MaternalGenealogyTarget;
}

export interface TraditionalTreeResponse {
  mode: string;
  genealogyId: string;
  totalPersons: number;
  roots: TraditionalTreeNode[];
}

export interface KinshipStepItem {
  toId: string;
  fromId: string;
  stepLabel: string;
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
  path?: KinshipStepItem[];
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
  canReview?: boolean;
  requesterId: string;
  reason?: null | string;
  branchId?: null | string;
  entityId?: null | string;
  reviewNote?: null | string;
  genealogyId?: null | string;
  proposedData: Record<string, unknown>;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
  genealogy?: null | { id: string; name: string; slug: string };
  branch?: null | { id: string; name: string; code?: null | string };
  requester?: { id: string; email: string; fullName?: null | string };
  reviewer?: null | { id: string; email: string; fullName?: null | string };
}

export interface AuditLogItem {
  id: string;
  action: string;
  entityId: string;
  createdAt: string;
  entityType: string;
  afterData?: unknown;
  beforeData?: unknown;
  reason?: null | string;
  source?: null | string;
  genealogyId?: null | string;
  actor?: null | { id: string; email: string; fullName?: null | string };
  approver?: null | { id: string; email: string; fullName?: null | string };
}

export interface PersonIdentityLinkItem {
  id: string;
  createdAt: string;
  reason?: null | string;
  evidenceText?: null | string;
  status: 'PENDING' | 'REJECTED' | 'CONFIRMED';
  sourcePerson: { id: string; fullName: string; birthYear?: null | number };
  targetPerson: { id: string; fullName: string; birthYear?: null | number };
  approvedBy?: null | { id: string; email: string; fullName?: null | string };
  proposedBy?: null | { id: string; email: string; fullName?: null | string };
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

export interface AlbumItem {
  id: string;
  title: string;
  createdAt: string;
  genealogyId: string;
  _count?: { media: number };
  description?: null | string;
  visibility: MediaVisibility;
}

export interface MediaItem {
  id: string;
  mimeType: string;
  createdAt: string;
  sizeBytes: number;
  storageKey: string;
  genealogyId: string;
  isDocument: boolean;
  title?: null | string;
  description?: null | string;
  visibility: MediaVisibility;
  album?: null | { id: string; title: string };
  person?: null | { id: string; fullName: string };
}

export interface KinshipCustomRuleItem {
  id: string;
  ruleKey: string;
  callSelf: string;
  callTarget: string;
  lineageSide: string;
  relationLabel: string;
  generationDelta: number;
  reverseCallSelf: string;
  reverseCallTarget: string;
  reverseRelationLabel: string;
}
