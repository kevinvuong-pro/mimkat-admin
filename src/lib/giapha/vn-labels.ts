import type {
  Gender,
  SiblingType,
  CalendarType,
  LivingStatus,
  MarriageStatus,
  MediaVisibility,
  ParentChildType,
  ApprovalActionType,
  VerificationStatus,
  GenealogyMemberRole,
  GenealogyVisibility,
  EffectiveAccessLevel,
  CrossGenealogyAccessLevel,
} from '@/types/giapha';

export const GENDER_LABELS: Record<Gender, string> = {
  MALE: 'Nam',
  FEMALE: 'Nữ',
  OTHER: 'Khác',
  UNKNOWN: 'Chưa rõ',
};

export const LIVING_STATUS_LABELS: Record<LivingStatus, string> = {
  ALIVE: 'Còn sống',
  DECEASED: 'Đã mất',
  UNKNOWN: 'Chưa rõ',
};

export const CALENDAR_LABELS: Record<CalendarType, string> = {
  LUNAR: 'Âm lịch',
  SOLAR: 'Dương lịch',
};

export const VERIFICATION_LABELS: Record<VerificationStatus, string> = {
  POSSIBLE: 'Có khả năng',
  CONFIRMED: 'Đã xác thực',
  UNKNOWN: 'Chưa đủ thông tin',
  INFERRED: 'Suy luận từ phả hệ',
  CONFLICTED: 'Đang mâu thuẫn tư liệu',
};

export const GENEALOGY_VISIBILITY_LABELS: Record<GenealogyVisibility, string> = {
  PUBLIC: 'Công khai',
  PRIVATE: 'Nội bộ dòng họ',
  UNLISTED: 'Chỉ người có liên kết',
};

export const MEMBER_ROLE_LABELS: Record<string, string> = {
  GUEST: 'Khách xem công khai',
  MEMBER: 'Thành viên dòng họ',
  EDITOR: 'Biên tập viên gia phả',
  SYSTEM_ADMIN: 'Quản trị hệ thống',
  GENEALOGY_ADMIN: 'Trưởng ban gia phả',
  BRANCH_ADMIN: 'Trưởng chi / Quản lý chi',
};

export const ACCESS_LEVEL_LABELS: Record<CrossGenealogyAccessLevel, string> = {
  VIEW: 'Chỉ xem sổ phả',
  ADMIN: 'Toàn quyền quản lý',
  EDITOR: 'Được cập nhật trực tiếp',
  PROPOSE: 'Được gửi đề xuất bổ sung',
};

export const EFFECTIVE_ACCESS_LABELS: Record<EffectiveAccessLevel, string> = {
  VIEW: 'Chỉ xem',
  EDITOR: 'Được chỉnh sửa',
  ADMIN: 'Quản trị gia phả',
  NONE: 'Chưa có quyền xem',
  PROPOSE: 'Thành viên (Đề xuất thay đổi)',
};

export const MEDIA_VISIBILITY_LABELS: Record<MediaVisibility, string> = {
  PRIVATE: 'Riêng tư cá nhân',
  PUBLIC: 'Công khai cho mọi người',
  BRANCH: 'Trong phạm vi chi / nhánh',
  GENEALOGY: 'Thành viên trong dòng họ',
  ADMIN_ONLY: 'Chỉ Ban quản trị dòng họ',
};

export const PARENT_CHILD_LABELS: Record<ParentChildType, string> = {
  STEP_MOTHER: 'Mẹ kế',
  STEP_FATHER: 'Cha dượng',
  ADOPTIVE_MOTHER: 'Mẹ nuôi',
  ADOPTIVE_FATHER: 'Cha nuôi',
  BIOLOGICAL_MOTHER: 'Mẹ ruột',
  BIOLOGICAL_FATHER: 'Cha ruột',
  OTHER: 'Quan hệ cha mẹ – con khác',
  UNKNOWN_PARENT: 'Cha / mẹ (chưa rõ chi tiết)',
};

export const MARRIAGE_STATUS_LABELS: Record<MarriageStatus, string> = {
  CURRENT: 'Vợ chồng',
  ENDED: 'Đã ly hôn / Kết thúc',
  UNKNOWN: 'Chưa rõ tình trạng',
  WIDOWED: 'Một người đã qua đời',
};

export const SIBLING_TYPE_LABELS: Record<SiblingType, string> = {
  ADOPTIVE: 'Anh chị em nuôi',
  FULL: 'Anh chị em ruột (cùng cha mẹ)',
  UNKNOWN: 'Anh chị em (chưa rõ chi tiết)',
  MATERNAL_HALF: 'Anh chị em cùng mẹ khác cha',
  PATERNAL_HALF: 'Anh chị em cùng cha khác mẹ',
};

export const APPROVAL_STATUS_LABELS: Record<string, string> = {
  REJECTED: 'Đã từ chối',
  APPROVED: 'Đã phê duyệt',
  PENDING: 'Đang chờ duyệt',
  CANCELLED: 'Đã hủy đề xuất',
};

export const APPROVAL_ACTION_LABELS: Record<string | ApprovalActionType, string> = {
  DELETE: 'Xóa thông tin',
  CREATE: 'Thêm mới thông tin',
  UPDATE: 'Cập nhật thông tin',
  MOVE_BRANCH: 'Chuyển chi / nhánh',
  ADD_MEMBER: 'Thêm thành viên dòng họ',
  REMOVE_MEMBER: 'Thu hồi quyền thành viên',
  CHANGE_GENERATION: 'Điều chỉnh số đời (thế hệ)',
  LINK_IDENTITY: 'Đối chiếu & liên kết hồ sơ trùng',
};

export const ENTITY_TYPE_LABELS: Record<string, string> = {
  Album: 'Bộ sưu tập ảnh',
  Genealogy: 'Sổ gia phả',
  Person: 'Hồ sơ cá nhân',
  Marriage: 'Quan hệ hôn nhân',
  Branch: 'Chi / nhánh dòng họ',
  ClanEvent: 'Sự kiện & Ngày giỗ',
  MediaItem: 'Tư liệu & Tài liệu',
  ApprovalRequest: 'Đề xuất chỉnh sửa',
  TimelineEvent: 'Mốc lịch sử dòng họ',
  GenealogyMember: 'Thành viên dòng họ',
  GenealogyPerson: 'Tộc nhân trong sổ phả',
  SiblingRelationship: 'Quan hệ anh chị em',
  BranchAccessGrant: 'Phân quyền quản lý chi',
  GenealogyAccessGrant: 'Quyền truy cập liên họ',
  GenealogyKinshipRule: 'Quy tắc xưng hô dòng họ',
  ParentChildRelationship: 'Quan hệ cha mẹ – con',
  PersonIdentityLink: 'Liên kết hồ sơ cùng một người',
};

export const AUDIT_ACTION_LABELS: Record<string, string> = {
  DELETE: 'Xóa',
  CREATE: 'Tạo mới',
  UPDATE: 'Cập nhật',
  CANCEL: 'Hủy đề xuất',
  UPSERT: 'Lưu / Cập nhật',
  REJECT: 'Từ chối đề xuất',
  LINK: 'Liên kết tài khoản',
  GRANT: 'Cấp quyền truy cập',
  APPROVE: 'Phê duyệt đề xuất',
  PROPOSE: 'Gửi đề xuất chỉnh sửa',
  REVOKE: 'Thu hồi quyền truy cập',
  SOFT_DELETE: 'Đưa vào lưu trữ ẩn',
  GRANT_ACCESS: 'Cấp quyền truy cập',
  REVOKE_ACCESS: 'Thu hồi quyền truy cập',
  LINK_IDENTITY: 'Xác nhận cùng một người',
  PROPOSE_LINK: 'Đề xuất đối chiếu hồ sơ trùng',
};

export const EVENT_TYPE_LABELS: Record<string, string> = {
  FUNERAL: 'Tang lễ',
  WEDDING: 'Hôn lễ / Đám cưới',
  OTHER: 'Sự kiện dòng họ khác',
  BIRTH: 'Khai sinh / Đầy tháng',
  CLAN_MEETING: 'Họp mặt dòng họ',
  ANCESTOR_WORSHIP: 'Giỗ Tổ dòng họ',
  FAMILY_EVENT: 'Việc họ / Gia đình',
  MEMORIAL_DAY: 'Ngày giỗ / Kỵ nhật',
  LONGEVITY_CELEBRATION: 'Lễ mừng thọ',
};

export const TIMELINE_CATEGORY_LABELS: Record<string, string> = {
  DEATH: 'Qua đời',
  BIRTH: 'Khai sinh',
  MARRIAGE: 'Hôn lễ',
  HONOR: 'Khoa bảng & Vinh danh',
  CLAN_EVENT: 'Sự kiện trọng đại dòng họ',
  MIGRATION: 'Di cư & Khai cơ lập nghiệp',
  ANCESTRAL_HALL: 'Xây dựng / Trùng tu Từ đường',
};

export const GRAPH_EDGE_LABELS: Record<string, string> = {
  CURRENT: 'Vợ chồng',
  WIDOWED: 'Vợ chồng',
  SIBLING: 'Anh chị em',
  FULL: 'Anh chị em ruột',
  OTHER: 'Quan hệ gia đình',
  STEP_MOTHER: 'Mẹ kế – Con',
  ADOPTIVE: 'Anh chị em nuôi',
  UNKNOWN: 'Quan hệ gia đình',
  PARENT_CHILD: 'Cha mẹ – Con',
  ENDED: 'Hôn nhân đã kết thúc',
  STEP_FATHER: 'Cha dượng – Con',
  ADOPTIVE_MOTHER: 'Mẹ nuôi – Con',
  UNKNOWN_PARENT: 'Cha / Mẹ – Con',
  ADOPTIVE_FATHER: 'Cha nuôi – Con',
  MARRIAGE: 'Hôn nhân (Vợ – Chồng)',
  BIOLOGICAL_MOTHER: 'Mẹ ruột – Con',
  BIOLOGICAL_FATHER: 'Cha ruột – Con',
  MATERNAL_HALF: 'Anh chị em cùng mẹ khác cha',
  PATERNAL_HALF: 'Anh chị em cùng cha khác mẹ',
};

export const LINEAGE_SIDE_LABELS: Record<string, string> = {
  SELF: 'Chính bản thân',
  PATERNAL: 'Họ hàng bên Nội',
  MATERNAL: 'Họ hàng bên Ngoại',
  UNKNOWN: 'Chưa xác định nhánh',
  COLLATERAL: 'Họ hàng theo nhánh',
  SIBLING: 'Anh chị em trong gia đình',
  AFFINAL: 'Quan hệ thông gia / Hôn nhân',
  MIXED: 'Quan hệ liên nhánh Nội – Ngoại',
  DIRECT: 'Quan hệ trực hệ (Ông bà – Cha mẹ – Con cháu)',
};

export const SENIORITY_LABELS: Record<string, string> = {
  LOWER: 'Vai dưới (Bề dưới)',
  EQUAL: 'Ngang hàng / Cùng vai',
  HIGHER: 'Vai trên (Bậc bề trên)',
  UNKNOWN: 'Chưa đủ thông tin phân vai',
};

export const IDENTITY_LINK_STATUS_LABELS: Record<string, string> = {
  PENDING: 'Đang chờ Ban quản trị xác minh',
  CONFIRMED: 'Đã xác nhận là cùng một người',
  REJECTED: 'Đã từ chối (Không phải cùng một người)',
};

const DATA_FIELD_LABELS: Record<string, string> = {
  name: 'Tên gọi',
  reason: 'Lý do',
  role: 'Vai trò',
  eventDay: 'Ngày',
  notes: 'Ghi chú',
  title: 'Tiêu đề',
  type: 'Phân loại',
  code: 'Mã ký hiệu',
  eventMonth: 'Tháng',
  gender: 'Giới tính',
  surname: 'Họ chính',
  biography: 'Tiểu sử',
  deathYear: 'Năm mất',
  email: 'Thư điện tử',
  entityId: 'Mã hồ sơ',
  hometown: 'Quê quán',
  status: 'Trạng thái',
  birthYear: 'Năm sinh',
  calendar: 'Loại lịch',
  fullName: 'Họ và tên',
  birthPlace: 'Nơi sinh',
  branchId: 'Chi / nhánh',
  endYear: 'Năm kết thúc',
  source: 'Nguồn tư liệu',
  eventYear: 'Năm diễn ra',
  startYear: 'Năm bắt đầu',
  birthOrder: 'Thứ tự sinh',
  genealogyId: 'Sổ gia phả',
  personId: 'Hồ sơ cá nhân',
  childId: 'Hồ sơ người con',
  headPersonId: 'Trưởng chi',
  parentId: 'Hồ sơ cha / mẹ',
  personBId: 'Người thứ hai',
  isPrimary: 'Liên kết chính',
  marriageId: 'Cuộc hôn nhân',
  personAId: 'Người thứ nhất',
  slug: 'Đường dẫn định danh',
  CommonName: 'Tên thường gọi',
  commonName: 'Tên thường gọi',
  location: 'Địa điểm tổ chức',
  orderIndex: 'Thứ tự sắp xếp',
  description: 'Mô tả chi tiết',
  localName: 'Tên gọi trong họ',
  dateText: 'Thời gian ghi nhận',
  userId: 'Tài khoản thành viên',
  visibility: 'Phạm vi hiển thị',
  branchRole: 'Vai trò trong chi',
  isRecurring: 'Lặp lại hằng năm',
  privacyLevel: 'Mức độ riêng tư',
  accessLevel: 'Mức quyền truy cập',
  startDateText: 'Thời điểm kết hôn',
  generationIndex: 'Đời thứ (Thế hệ)',
  livingStatus: 'Tình trạng hiện tại',
  occupation: 'Nghề nghiệp / Chức vụ',
  relationNote: 'Ghi chú mối liên hệ',
  burialPlace: 'Nơi an táng / Mộ phần',
  deathDateText: 'Ngày mất / Ngày giỗ',
  historyNotes: 'Ghi chép lịch sử chi',
  parentBranchId: 'Trực thuộc chi cha',
  siblingType: 'Loại quan hệ anh chị em',
  evidenceText: 'Căn cứ tư liệu đối chiếu',
  relationType: 'Loại quan hệ cha mẹ – con',
  targetPersonId: 'Hồ sơ đối chiếu thứ hai',
  verificationStatus: 'Trạng thái xác thực',
  birthDateText: 'Ngày sinh ghi theo phả cũ',
  isPatrilineal: 'Thuộc huyết thống bên nội',
  originPlace: 'Nguyên quán / Đất phát tích',
  sourcePersonId: 'Hồ sơ đối chiếu thứ nhất',
  courtesyName: 'Tên tự / Tên hiệu / Tên thụy',
  isPrimaryAncestor: 'Thủy Tổ gốc của dòng họ',
  historicalNotes: 'Tư liệu & Ghi chép lịch sử',
  marriageOrderB: 'Đời hôn nhân (người thứ hai)',
  marriageOrderA: 'Đời hôn nhân (người thứ nhất)',
  birthOrderInFamily: 'Con thứ mấy trong gia đình',
};

export function getGenderLabel(value?: null | string): string {
  if (!value) return 'Chưa rõ';
  return GENDER_LABELS[value as Gender] ?? value;
}

export function getLivingStatusLabel(value?: null | string): string {
  if (!value) return 'Chưa rõ';
  return LIVING_STATUS_LABELS[value as LivingStatus] ?? value;
}

export function getCalendarLabel(value?: null | string): string {
  if (!value) return 'Dương lịch';
  return CALENDAR_LABELS[value as CalendarType] ?? value;
}

export function getVerificationLabel(value?: null | string): string {
  if (!value) return 'Chưa xác thực';
  return VERIFICATION_LABELS[value as VerificationStatus] ?? value;
}

export function getGenealogyVisibilityLabel(value?: null | string): string {
  if (!value) return 'Nội bộ dòng họ';
  return GENEALOGY_VISIBILITY_LABELS[value as GenealogyVisibility] ?? value;
}

export function getMemberRoleLabel(value?: null | string | GenealogyMemberRole): string {
  if (!value) return 'Khách xem';
  return MEMBER_ROLE_LABELS[value] ?? value;
}

export function getAccessLevelLabel(value?: null | string): string {
  if (!value) return 'Chỉ xem';
  return (
    ACCESS_LEVEL_LABELS[value as CrossGenealogyAccessLevel] ??
    EFFECTIVE_ACCESS_LABELS[value as EffectiveAccessLevel] ??
    value
  );
}

export function getMediaVisibilityLabel(value?: null | string): string {
  if (!value) return 'Thành viên trong dòng họ';
  return MEDIA_VISIBILITY_LABELS[value as MediaVisibility] ?? value;
}

export function getParentChildLabel(value?: null | string): string {
  if (!value) return 'Cha mẹ – Con';
  return PARENT_CHILD_LABELS[value as ParentChildType] ?? value;
}

export function getMarriageStatusLabel(value?: null | string): string {
  if (!value) return 'Vợ chồng';
  return MARRIAGE_STATUS_LABELS[value as MarriageStatus] ?? value;
}

export function getSiblingTypeLabel(value?: null | string): string {
  if (!value) return 'Anh chị em';
  return SIBLING_TYPE_LABELS[value as SiblingType] ?? value;
}

export function getApprovalStatusLabel(value?: null | string): string {
  if (!value) return 'Đang chờ duyệt';
  return APPROVAL_STATUS_LABELS[value] ?? value;
}

export function getApprovalActionLabel(value?: null | string): string {
  if (!value) return 'Thay đổi dữ liệu';
  return APPROVAL_ACTION_LABELS[value] ?? value;
}

export function getEntityTypeLabel(value?: null | string): string {
  if (!value) return 'Dữ liệu gia phả';
  return ENTITY_TYPE_LABELS[value] ?? value;
}

export function getAuditActionLabel(value?: null | string): string {
  if (!value) return 'Thao tác hệ thống';
  if (AUDIT_ACTION_LABELS[value]) return AUDIT_ACTION_LABELS[value];
  if (APPROVAL_ACTION_LABELS[value]) return APPROVAL_ACTION_LABELS[value];
  if (value.startsWith('APPROVED:')) {
    const sub = value.slice('APPROVED:'.length);
    const subLabel = APPROVAL_ACTION_LABELS[sub] ?? AUDIT_ACTION_LABELS[sub] ?? sub;
    return `Đã phê duyệt: ${subLabel}`;
  }
  if (value.startsWith('REJECTED:')) {
    const sub = value.slice('REJECTED:'.length);
    const subLabel = APPROVAL_ACTION_LABELS[sub] ?? AUDIT_ACTION_LABELS[sub] ?? sub;
    return `Đã từ chối: ${subLabel}`;
  }
  return value;
}

export function getEventTypeLabel(value?: null | string): string {
  if (!value) return 'Sự kiện dòng họ';
  return EVENT_TYPE_LABELS[value] ?? value;
}

export function getTimelineCategoryLabel(value?: null | string): string {
  if (!value) return 'Sự kiện lịch sử';
  return TIMELINE_CATEGORY_LABELS[value] ?? value;
}

export function getGraphEdgeLabel(kind?: null | string, label?: null | string): string {
  if (label && GRAPH_EDGE_LABELS[label]) {
    return GRAPH_EDGE_LABELS[label];
  }
  if (kind && GRAPH_EDGE_LABELS[kind]) {
    return GRAPH_EDGE_LABELS[kind];
  }
  return label || kind || 'Quan hệ gia đình';
}

export function getLineageSideLabel(value?: null | string): string {
  if (!value) return 'Chưa xác định';
  return LINEAGE_SIDE_LABELS[value] ?? value;
}

export function getSeniorityLabel(value?: null | string): string {
  if (!value) return 'Chưa xác định';
  return SENIORITY_LABELS[value] ?? value;
}

export function getIdentityLinkStatusLabel(value?: null | string): string {
  if (!value) return 'Đang chờ xác minh';
  return IDENTITY_LINK_STATUS_LABELS[value] ?? value;
}

/**
 * Generates a URL-safe ASCII slug from a Vietnamese clan title so elderly users
 * never need to type technical URL slugs manually.
 */
export function slugifyVietnamese(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

/**
 * Formats a person's birth/death years and living status into natural Vietnamese.
 */
export function formatPersonLifespan(person: {
  birthYear?: null | number;
  deathYear?: null | number;
  birthDateText?: null | string;
  deathDateText?: null | string;
  livingStatus?: null | string | LivingStatus;
}): string {
  const birthPart = person.birthYear
    ? `Sinh ${person.birthYear}`
    : person.birthDateText
      ? `Sinh ${person.birthDateText}`
      : null;

  const deathPart = person.deathYear
    ? `Mất ${person.deathYear}`
    : person.deathDateText
      ? `Mất ${person.deathDateText}`
      : person.livingStatus === 'DECEASED'
        ? 'Đã mất'
        : null;

  if (birthPart && deathPart) {
    return `${birthPart} – ${deathPart}`;
  }
  if (birthPart) {
    if (person.livingStatus === 'ALIVE') return `${birthPart} • Còn sống`;
    return birthPart;
  }
  if (deathPart) {
    return deathPart;
  }
  if (person.livingStatus === 'ALIVE') return 'Còn sống';
  if (person.livingStatus === 'DECEASED') return 'Đã mất';
  return 'Chưa rõ năm sinh';
}

export function formatTraditionalDate(params: {
  day?: null | number;
  year?: null | number;
  month?: null | number;
  dateText?: null | string;
  calendar?: null | string | CalendarType;
}): string {
  const cal = params.calendar ? ` (${getCalendarLabel(params.calendar)})` : '';
  if (params.day && params.month && params.year) {
    return `Ngày ${params.day}/${params.month}/${params.year}${cal}`;
  }
  if (params.day && params.month) {
    return `Ngày ${params.day} tháng ${params.month}${cal}`;
  }
  if (params.month && params.year) {
    return `Tháng ${params.month}/${params.year}${cal}`;
  }
  if (params.year) {
    return `Năm ${params.year}${cal}`;
  }
  if (params.dateText) {
    return `${params.dateText}${cal}`;
  }
  return 'Chưa ghi rõ ngày tháng';
}

function formatSingleFieldValue(key: string, val: unknown): string {
  if (val === null || val === undefined || val === '') return 'Không có';
  if (typeof val === 'boolean') return val ? 'Có' : 'Không';
  if (typeof val === 'number') return String(val);
  if (typeof val === 'string') {
    if (key === 'gender') return getGenderLabel(val);
    if (key === 'livingStatus') return getLivingStatusLabel(val);
    if (key === 'calendar' || key === 'birthCalendar' || key === 'deathCalendar') {
      return getCalendarLabel(val);
    }
    if (key === 'visibility' || key === 'privacyLevel') {
      return (
        GENEALOGY_VISIBILITY_LABELS[val as GenealogyVisibility] ?? getMediaVisibilityLabel(val)
      );
    }
    if (key === 'role') return getMemberRoleLabel(val);
    if (key === 'accessLevel') return getAccessLevelLabel(val);
    if (key === 'relationType') return getParentChildLabel(val);
    if (key === 'siblingType') return getSiblingTypeLabel(val);
    if (key === 'status' || key === 'verificationStatus') {
      return (
        MARRIAGE_STATUS_LABELS[val as MarriageStatus] ??
        VERIFICATION_LABELS[val as VerificationStatus] ??
        APPROVAL_STATUS_LABELS[val] ??
        val
      );
    }
    return val;
  }
  if (Array.isArray(val)) {
    return val.length === 0 ? 'Trống' : val.map((item) => String(item)).join(', ');
  }
  return JSON.stringify(val);
}

/**
 * Converts a raw record (e.g. approval `proposedData` or audit `beforeData` / `afterData`)
 * into friendly Vietnamese label-value rows so non-technical users never face raw JSON blobs.
 */
export function formatDataEntriesForDisplay(
  data: unknown,
): Array<{ key: string; label: string; value: string }> {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return [];
  }
  const hiddenTechnicalKeys = new Set(['id', 'deletedAt', 'createdAt', 'updatedAt']);
  const entries: Array<{ key: string; label: string; value: string }> = [];

  for (const [key, rawValue] of Object.entries(data as Record<string, unknown>)) {
    if (hiddenTechnicalKeys.has(key)) continue;
    if (rawValue === undefined || rawValue === null || rawValue === '') continue;
    entries.push({
      key,
      label: DATA_FIELD_LABELS[key] ?? key,
      value: formatSingleFieldValue(key, rawValue),
    });
  }

  return entries;
}

/**
 * Translates common English runtime/backend error strings into clear, respectful Vietnamese.
 */
export function toFriendlyVietnameseError(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message.trim() : '';
  if (!raw) return fallback;

  const lower = raw.toLowerCase();
  if (lower.includes('insufficient permission') || lower.includes('forbidden')) {
    return 'Bạn chưa được cấp quyền để thực hiện thao tác này.';
  }
  if (lower.includes('unauthorized') || lower.includes('unauthenticated')) {
    return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
  }
  if (lower.includes('not found')) {
    return 'Không tìm thấy dữ liệu yêu cầu hoặc hồ sơ đã bị xóa.';
  }
  if (lower.includes('slug') && (lower.includes('exist') || lower.includes('taken'))) {
    return 'Tên định danh sổ gia phả này đã tồn tại. Vui lòng chọn tên khác.';
  }
  if (lower.includes('network error') || lower.includes('failed to fetch')) {
    return 'Không thể kết nối tới máy chủ. Vui lòng kiểm tra mạng và thử lại.';
  }
  // If message already contains Vietnamese diacritics or spaces in Vietnamese, return it
  if (/[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(raw)) {
    return raw;
  }
  return fallback;
}
