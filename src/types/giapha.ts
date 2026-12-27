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
  | 'MOVE_BRANCH'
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

export type MembershipStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type MembershipRole = 'MEMBER' | 'BRANCH_ADMIN' | 'GENEALOGY_ADMIN';

export interface GenealogyMembershipItem {
  id: string;
  userId: string;
  createdAt: string;
  updatedAt: string;
  genealogyId: string;
  role: MembershipRole;
  branchId: null | string;
  status: MembershipStatus;
  reviewedAt: null | string;
  reviewNote: null | string;
  requestNote: null | string;
  reviewedById: null | string;
  branch?: null | { id: string; name: string; code?: null | string };
  reviewedBy?: null | { id: string; email: string; fullName: null | string };
  user?: {
    id: string;
    email: string;
    avatar: null | string;
    fullName: null | string;
    username: null | string;
  };
  genealogy?: {
    id: string;
    name: string;
    slug: string;
    surname: null | string;
    originPlace: null | string;
    visibility: GenealogyVisibility;
  };
}

export interface DiscoverGenealogyItem {
  id: string;
  name: string;
  slug: string;
  surname: null | string;
  description: null | string;
  originPlace: null | string;
  _count: { branches: number };
  visibility: GenealogyVisibility;
  branches: Array<{ id: string; name: string; code: null | string }>;
  myMembership: null | {
    id: string;
    role: MembershipRole;
    branchId: null | string;
    status: MembershipStatus;
    reviewNote: null | string;
  };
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
  headPerson?: null | { id: string; fullName: string; commonName?: null | string };
}

export interface GenealogyItem {
  id: string;
  name: string;
  slug: string;
  branches?: BranchItem[];
  surname?: null | string;
  description?: null | string;
  originPlace?: null | string;
  visibility: GenealogyVisibility;
  defaultRuleSet?: null | { id: string; code: string; name: string; scope: string };
  myMembership?: null | {
    id: string;
    role: MembershipRole;
    branchId: null | string;
    status: MembershipStatus;
  };
  _count?: {
    persons?: number;
    branches?: number;
    marriages?: number;
    memberships?: number;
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

export type MemberPositionType = 'ROOT' | 'CHILD' | 'SPOUSE';

export interface GenealogyPersonDetailItem extends GenealogyPersonItem {
  canEdit: boolean;
  siblings: Array<{
    id: string;
    siblingType: SiblingType;
    sibling: {
      id: string;
      gender: Gender;
      fullName: string;
      birthYear?: null | number;
    };
  }>;
  children: Array<{
    id: string;
    birthOrder?: null | number;
    marriageId?: null | string;
    relationType: ParentChildType;
    child: {
      id: string;
      gender: Gender;
      fullName: string;
      birthYear?: null | number;
      deathYear?: null | number;
      livingStatus: LivingStatus;
    };
  }>;
  parents: Array<{
    id: string;
    birthOrder?: null | number;
    marriageId?: null | string;
    relationType: ParentChildType;
    parent: {
      id: string;
      gender: Gender;
      fullName: string;
      birthYear?: null | number;
      deathYear?: null | number;
      livingStatus: LivingStatus;
    };
  }>;
  marriages: Array<{
    id: string;
    childrenCount: number;
    status: MarriageStatus;
    endYear?: null | number;
    startYear?: null | number;
    marriageOrder?: null | number;
    spouse: {
      id: string;
      gender: Gender;
      fullName: string;
      birthYear?: null | number;
      deathYear?: null | number;
      livingStatus: LivingStatus;
    };
  }>;
}

export interface AddGenealogyMemberPayload {
  notes?: string;
  gender?: Gender;
  fullName: string;
  branchId?: string;
  hometown?: string;
  parentId?: string;
  spouseId?: string;
  biography?: string;
  birthYear?: number;
  deathYear?: number;
  localName?: string;
  birthPlace?: string;
  branchRole?: string;
  commonName?: string;
  marriageId?: string;
  occupation?: string;
  burialPlace?: string;
  courtesyName?: string;
  birthDateText?: string;
  deathDateText?: string;
  marriageOrder?: number;
  isPatrilineal?: boolean;
  allowDuplicate?: boolean;
  generationIndex?: number;
  historicalNotes?: string;
  marriageStartYear?: number;
  birthOrderInFamily?: number;
  isPrimaryAncestor?: boolean;
  livingStatus?: LivingStatus;
  birthCalendar?: CalendarType;
  deathCalendar?: CalendarType;
  marriageStartDateText?: string;
  privacyLevel?: MediaVisibility;
  relationType?: ParentChildType;
  marriageStatus?: MarriageStatus;
  positionType: MemberPositionType;
}

export interface UpdateGenealogyMemberPayload {
  notes?: string;
  gender?: Gender;
  fullName?: string;
  hometown?: string;
  biography?: string;
  birthYear?: number;
  deathYear?: number;
  localName?: string;
  birthPlace?: string;
  branchRole?: string;
  commonName?: string;
  occupation?: string;
  burialPlace?: string;
  courtesyName?: string;
  birthDateText?: string;
  deathDateText?: string;
  genealogyNotes?: string;
  isPatrilineal?: boolean;
  branchId?: null | string;
  generationIndex?: number;
  historicalNotes?: string;
  birthOrderInFamily?: number;
  isPrimaryAncestor?: boolean;
  livingStatus?: LivingStatus;
  birthCalendar?: CalendarType;
  deathCalendar?: CalendarType;
  privacyLevel?: MediaVisibility;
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
