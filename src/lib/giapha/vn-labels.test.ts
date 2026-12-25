import { it, expect, describe } from 'vitest';

import {
  getGenderLabel,
  EVENT_TYPE_LABELS,
  slugifyVietnamese,
  getEntityTypeLabel,
  getAuditActionLabel,
  getParentChildLabel,
  formatPersonLifespan,
  formatTraditionalDate,
  toFriendlyVietnameseError,
  formatDataEntriesForDisplay,
  getGenealogyVisibilityLabel,
} from './vn-labels';

describe('vn-labels Vietnamese genealogy helpers', () => {
  it('translates technical enum codes into natural Vietnamese labels', () => {
    expect(getGenderLabel('MALE')).toBe('Nam');
    expect(getGenderLabel('FEMALE')).toBe('Nữ');
    expect(getGenealogyVisibilityLabel('PRIVATE')).toBe('Nội bộ dòng họ');
    expect(getParentChildLabel('BIOLOGICAL_MOTHER')).toBe('Mẹ ruột');
    expect(getEntityTypeLabel('ParentChildRelationship')).toBe('Quan hệ cha mẹ – con');
    expect(getAuditActionLabel('GRANT')).toBe('Cấp quyền truy cập');
    expect(getAuditActionLabel('APPROVED:CREATE')).toBe('Đã phê duyệt: Thêm mới thông tin');
    expect(getAuditActionLabel('REJECTED:UPDATE')).toBe('Đã từ chối: Cập nhật thông tin');
  });

  it('auto-generates clean ASCII slugs from Vietnamese clan names', () => {
    expect(slugifyVietnamese('Gia phả Họ Đặng Đông Ngạc')).toBe('gia-pha-ho-dang-dong-ngac');
    expect(slugifyVietnamese('  Họ Nguyễn Tiên Điền (Chi 2)  ')).toBe('ho-nguyen-tien-dien-chi-2');
  });

  it('formats person lifespans and lunar/solar dates clearly for elders', () => {
    expect(
      formatPersonLifespan({ birthYear: 1920, deathYear: 1998, livingStatus: 'DECEASED' }),
    ).toBe('Sinh 1920 – Mất 1998');
    expect(formatPersonLifespan({ birthYear: 1955, livingStatus: 'ALIVE' })).toBe(
      'Sinh 1955 • Còn sống',
    );
    expect(formatTraditionalDate({ day: 10, month: 3, calendar: 'LUNAR' })).toBe(
      'Ngày 10 tháng 3 (Âm lịch)',
    );
  });

  it('converts proposedData records into readable Vietnamese field pairs', () => {
    const rows = formatDataEntriesForDisplay({
      gender: 'MALE',
      birthYear: 1945,
      id: 'hidden-id',
      fullName: 'Nguyễn Văn An',
    });
    expect(rows).toHaveLength(3);
    expect([...rows].sort((a, b) => a.key.localeCompare(b.key))).toEqual([
      { value: '1945', key: 'birthYear', label: 'Năm sinh' },
      { key: 'fullName', label: 'Họ và tên', value: 'Nguyễn Văn An' },
      { value: 'Nam', key: 'gender', label: 'Giới tính' },
    ]);
  });

  it('translates English runtime error messages into polite Vietnamese', () => {
    expect(toFriendlyVietnameseError(new Error('Forbidden resource'), 'Lỗi mặc định')).toBe(
      'Bạn chưa được cấp quyền để thực hiện thao tác này.',
    );
    expect(
      toFriendlyVietnameseError(new Error('Dữ liệu họ tộc không hợp lệ'), 'Lỗi mặc định'),
    ).toBe('Dữ liệu họ tộc không hợp lệ');
  });

  it('EVENT_TYPE_LABELS contains only valid Prisma EventType enum keys', () => {
    const validPrismaEventTypes = [
      'ANCESTOR_WORSHIP',
      'MEMORIAL_DAY',
      'CLAN_MEETING',
      'LONGEVITY_CELEBRATION',
      'WEDDING',
      'FUNERAL',
      'BIRTH',
      'FAMILY_EVENT',
      'OTHER',
    ];
    expect(Object.keys(EVENT_TYPE_LABELS).sort()).toEqual(validPrismaEventTypes.sort());
  });
});
