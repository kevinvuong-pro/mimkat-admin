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
export type MediaVisibility = 'PUBLIC' | 'PRIVATE' | 'GENEALOGY' | 'ADMIN_ONLY';
export type ParentChildType =
  | 'OTHER'
  | 'STEP_FATHER'
  | 'STEP_MOTHER'
  | 'UNKNOWN_PARENT'
  | 'ADOPTIVE_FATHER'
  | 'ADOPTIVE_MOTHER'
  | 'BIOLOGICAL_FATHER'
  | 'BIOLOGICAL_MOTHER';
export type MarriageStatus = 'ENDED' | 'CURRENT';
export type ApprovalActionType = 'CREATE' | 'DELETE' | 'UPDATE' | 'CHANGE_GENERATION';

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
export type MembershipRole = 'ADMIN' | 'MEMBER';

export interface GenealogyMembershipItem {
  id: string;
  userId: string;
  createdAt: string;
  updatedAt: string;
  genealogyId: string;
  role: MembershipRole;
  status: MembershipStatus;
  reviewedAt: null | string;
  reviewNote: null | string;
  requestNote: null | string;
  reviewedById: null | string;
  reviewedBy?: null | { id: string; email: string; fullName: null | string };
  genealogy?: {
    id: string;
    name: string;
    surname: null | string;
    originPlace: null | string;
  };
  user?: {
    id: string;
    email: string;
    avatar: null | string;
    fullName: null | string;
    username: null | string;
  };
}

export interface DiscoverGenealogyItem {
  id: string;
  name: string;
  surname: null | string;
  description: null | string;
  originPlace: null | string;
  _count: { persons: number };
  myMembership: null | {
    id: string;
    role: MembershipRole;
    status: MembershipStatus;
    reviewNote: null | string;
  };
}

export interface PersonItem {
  id: string;
  gender: Gender;
  fullName: string;
  genealogyId: string;
  hasFather?: boolean;
  hasMother?: boolean;
  notes?: null | string;
  isPatrilineal: boolean;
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
  isPrimaryAncestor: boolean;
  livingStatus: LivingStatus;
  occupation?: null | string;
  burialPlace?: null | string;
  birthCalendar?: CalendarType;
  courtesyName?: null | string;
  deathCalendar?: CalendarType;
  birthDateText?: null | string;
  deathDateText?: null | string;
  privacyLevel: MediaVisibility;
  generationIndex?: null | number;
  historicalNotes?: null | string;
  birthDatePrecision?: DatePrecision;
  birthOrderInFamily?: null | number;
  deathDatePrecision?: DatePrecision;
  verificationStatus: VerificationStatus;
}

export interface GenealogyItem {
  id: string;
  name: string;
  surname?: null | string;
  description?: null | string;
  originPlace?: null | string;
  myMembership?: null | {
    id: string;
    role: MembershipRole;
    status: MembershipStatus;
  };
  _count?: {
    persons?: number;
    marriages?: number;
    memberships?: number;
    parentChildren?: number;
  };
}

export type MemberPositionType = 'ROOT' | 'CHILD' | 'SPOUSE' | 'STANDALONE';

export interface PersonDetailItem extends PersonItem {
  canEdit: boolean;
  children: Array<{
    id: string;
    notes?: null | string;
    source?: null | string;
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
    notes?: null | string;
    source?: null | string;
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
    notes?: null | string;
    source?: null | string;
    status: MarriageStatus;
    endYear?: null | number;
    startYear?: null | number;
    marriageOrder?: null | number;
    marriageOrderA?: null | number;
    marriageOrderB?: null | number;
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
  hometown?: string;
  parentId?: string;
  spouseId?: string;
  biography?: string;
  birthYear?: number;
  deathYear?: number;
  birthPlace?: string;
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
  gender?: Gender;
  fullName?: string;
  notes?: null | string;
  isPatrilineal?: boolean;
  hometown?: null | string;
  biography?: null | string;
  birthYear?: null | number;
  deathYear?: null | number;
  birthPlace?: null | string;
  commonName?: null | string;
  occupation?: null | string;
  burialPlace?: null | string;
  isPrimaryAncestor?: boolean;
  livingStatus?: LivingStatus;
  birthCalendar?: CalendarType;
  courtesyName?: null | string;
  deathCalendar?: CalendarType;
  birthDateText?: null | string;
  deathDateText?: null | string;
  privacyLevel?: MediaVisibility;
  generationIndex?: null | number;
  historicalNotes?: null | string;
  birthOrderInFamily?: null | number;
}

export interface CreateMarriagePayload {
  notes?: string;
  source?: string;
  endYear?: number;
  personAId: string;
  personBId?: string;
  startYear?: number;
  spouseName?: string;
  endDateText?: string;
  spouseGender?: Gender;
  startDateText?: string;
  marriageOrderA?: number;
  marriageOrderB?: number;
  status?: MarriageStatus;
  allowDuplicate?: boolean;
  spouseBirthYear?: number;
}

export interface UpdateMarriagePayload {
  notes?: null | string;
  source?: null | string;
  endYear?: null | number;
  marriageOrderA?: number;
  marriageOrderB?: number;
  status?: MarriageStatus;
  startYear?: null | number;
  endDateText?: null | string;
  startDateText?: null | string;
}

export interface CreateParentChildPayload {
  notes?: string;
  source?: string;
  childId?: string;
  parentId?: string;
  birthOrder?: number;
  marriageId?: string;
  newPersonName?: string;
  allowDuplicate?: boolean;
  newPersonGender?: Gender;
  newPersonBirthYear?: number;
  relationType?: ParentChildType;
}

export interface UpdateParentChildPayload {
  notes?: null | string;
  source?: null | string;
  birthOrder?: null | number;
  marriageId?: null | string;
  relationType?: ParentChildType;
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
  avatarUrl: null | string;
  birthYear: null | number;
  deathYear: null | number;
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

export interface UnlinkedTreeMember {
  gender: Gender;
  fullName: string;
  personId: string;
  livingStatus: string;
  isPatrilineal: boolean;
  birthYear: null | number;
  deathYear: null | number;
  generationIndex: null | number;
}

export interface TraditionalTreeResponse {
  mode: string;
  genealogyId: string;
  totalPersons: number;
  roots: TraditionalTreeNode[];
  unlinkedMembers: UnlinkedTreeMember[];
}

export interface ApprovalRequestItem {
  id: string;
  createdAt: string;
  actionType: string;
  entityType: string;
  canReview?: boolean;
  requesterId: string;
  reason?: null | string;
  entityId?: null | string;
  reviewNote?: null | string;
  genealogyId?: null | string;
  proposedData: Record<string, unknown>;
  genealogy?: null | { id: string; name: string };
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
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
