import type {
  Gender,
  ProposalType,
  GenealogyRole,
  MilestoneType,
  MarriageStatus,
  ProposalStatus,
  ParentChildType,
  MembershipStatus,
  DocumentAccessLevel,
} from '@/types/genealogy';

export const GENDER_LABELS: Record<Gender, string> = {
  MALE: 'Nam',
  FEMALE: 'Nữ',
  OTHER: 'Khác',
  UNKNOWN: 'Chưa rõ',
};

export const GENEALOGY_ROLE_LABELS: Record<GenealogyRole, string> = {
  OWNER: 'Chủ sở hữu',
  MEMBER: 'Thành viên',
  ADMIN: 'Quản trị viên',
};

export const MEMBERSHIP_STATUS_LABELS: Record<MembershipStatus, string> = {
  CANCELLED: 'Đã hủy',
  REJECTED: 'Từ chối',
  APPROVED: 'Đã duyệt',
  PENDING: 'Chờ duyệt',
  REVOKED: 'Đã thu hồi',
};

export const PARENT_CHILD_TYPE_LABELS: Record<ParentChildType, string> = {
  OTHER: 'Khác',
  STEP: 'Con riêng',
  ADOPTED: 'Con nuôi',
  FOSTER: 'Con đỡ đầu',
  BIOLOGICAL: 'Con ruột',
};

export const MARRIAGE_STATUS_LABELS: Record<MarriageStatus, string> = {
  WIDOWED: 'Góa',
  CURRENT: 'Hiện tại',
  ENDED: 'Đã kết thúc',
  SEPARATED: 'Ly thân',
  DIVORCED: 'Đã ly hôn',
};

export const PROPOSAL_TYPE_LABELS: Record<ProposalType, string> = {
  ADD_SPOUSE: 'Thêm vợ/chồng',
  UPDATE_SPOUSE: 'Cập nhật vợ/chồng',
  CREATE_PERSON: 'Thêm thành viên mới',
  REMOVE_SPOUSE: 'Xóa quan hệ vợ/chồng',
  ADD_CHILD_RELATIONSHIP: 'Thêm quan hệ con',
  REMOVE_CHILD_RELATIONSHIP: 'Xóa quan hệ con',
  ADD_PARENT_RELATIONSHIP: 'Thêm quan hệ bố/mẹ',
  UPDATE_PERSON: 'Cập nhật thông tin thành viên',
  REMOVE_PARENT_RELATIONSHIP: 'Xóa quan hệ bố/mẹ',
};

export const PROPOSAL_STATUS_LABELS: Record<ProposalStatus, string> = {
  CANCELLED: 'Đã hủy',
  REJECTED: 'Từ chối',
  APPROVED: 'Đã duyệt',
  PENDING: 'Chờ duyệt',
};

export const MILESTONE_TYPE_LABELS: Record<MilestoneType, string> = {
  OTHER: 'Khác',
  DEATH: 'Ngày mất',
  WEDDING: 'Ngày cưới',
  BIRTHDAY: 'Sinh nhật',
  REUNION: 'Họp mặt gia đình',
  DEATH_ANNIVERSARY: 'Ngày giỗ',
  ACHIEVEMENT: 'Thành tựu gia đình',
  HISTORICAL_EVENT: 'Sự kiện lịch sử',
};

export const ACCESS_LEVEL_LABELS: Record<DocumentAccessLevel, string> = {
  ADMINS_ONLY: 'Chỉ quản trị viên',
  ALL_MEMBERS: 'Tất cả thành viên',
};

export function formatPartialDate(
  year?: null | number,
  month?: null | number,
  day?: null | number,
  isLunar?: boolean,
): string {
  if (!year && !month && !day) return 'Chưa rõ';
  const parts: string[] = [];
  if (day) parts.push(String(day).padStart(2, '0'));
  if (month) parts.push(String(month).padStart(2, '0'));
  if (year) parts.push(String(year));
  const formatted = parts.join('/');
  return isLunar ? `${formatted} (ÂL)` : formatted;
}

export function formatAgeLabel(age: null | number | undefined, isDeceased: boolean): string {
  if (age === null || age === undefined) return 'Chưa rõ tuổi';
  return isDeceased ? `Hưởng thọ ${age} tuổi` : `${age} tuổi`;
}

export function formatLifeYears(person: {
  isDeceased: boolean;
  birthYear?: null | number;
  deathYear?: null | number;
  birthLunarYear?: null | number;
  deathLunarYear?: null | number;
}): string {
  const birth =
    person.birthYear != null
      ? String(person.birthYear)
      : person.birthLunarYear != null
        ? `${person.birthLunarYear} (ÂL)`
        : '?';

  if (!person.isDeceased) return `${birth} – nay`;

  const death =
    person.deathYear != null
      ? String(person.deathYear)
      : person.deathLunarYear != null
        ? `${person.deathLunarYear} (ÂL)`
        : '?';

  return `${birth} – ${death}`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
