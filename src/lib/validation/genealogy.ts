export interface PartialDateInput {
  day: null | number;
  year: null | number;
  month: null | number;
}

function isGregorianLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function getMaxDaysInMonth(month: number, year: null | number): number {
  switch (month) {
    case 2:
      return year ? (isGregorianLeapYear(year) ? 29 : 28) : 29;
    case 4:
    case 6:
    case 9:
    case 11:
      return 30;
    default:
      return 31;
  }
}

export function parseStrictOptionalInt(
  raw: string,
  fieldLabel: string,
  min: number,
  max: number,
): { error?: string; value: null | number } {
  const trimmed = raw.trim();
  if (!trimmed) return { value: null };

  if (!/^\d+$/.test(trimmed)) {
    return { value: null, error: `${fieldLabel} phải là số nguyên hợp lệ` };
  }

  const num = Number(trimmed);
  if (!Number.isInteger(num) || num < min || num > max) {
    return { value: null, error: `${fieldLabel} phải nằm trong khoảng ${min}–${max}` };
  }

  return { value: num };
}

export function validatePartialDateFields(
  raw: { day: string; year: string; month: string; isLunar?: boolean },
  label: string,
): { error?: string; date?: PartialDateInput } {
  const yearRes = parseStrictOptionalInt(raw.year, `Năm (${label})`, 1, 9999);
  if (yearRes.error) return { error: yearRes.error };

  const monthRes = parseStrictOptionalInt(raw.month, `Tháng (${label})`, 1, 12);
  if (monthRes.error) return { error: monthRes.error };

  const dayRes = parseStrictOptionalInt(raw.day, `Ngày (${label})`, 1, raw.isLunar ? 30 : 31);
  if (dayRes.error) return { error: dayRes.error };

  if (dayRes.value !== null && monthRes.value === null) {
    return { error: `Vui lòng nhập tháng cho ${label.toLowerCase()} khi đã nhập ngày` };
  }

  if (dayRes.value !== null && monthRes.value !== null) {
    const maxDay = raw.isLunar ? 30 : getMaxDaysInMonth(monthRes.value, yearRes.value);
    if (dayRes.value > maxDay) {
      return {
        error: `Ngày ${dayRes.value} không hợp lệ với tháng ${monthRes.value}${yearRes.value ? `/${yearRes.value}` : ''}${raw.isLunar ? ' (ÂL)' : ''}`,
      };
    }
  }

  return {
    date: {
      day: dayRes.value,
      year: yearRes.value,
      month: monthRes.value,
    },
  };
}

export function validateChronologicalDates(
  start: PartialDateInput,
  end: PartialDateInput,
  startLabel: string,
  endLabel: string,
): null | string {
  if (!start.year || !end.year) return null;

  if (end.year < start.year) {
    return `${endLabel} không thể nhỏ hơn ${startLabel.toLowerCase()}`;
  }
  if (end.year === start.year && start.month && end.month) {
    if (end.month < start.month) {
      return `${endLabel} không thể nhỏ hơn ${startLabel.toLowerCase()}`;
    }
    if (end.month === start.month && start.day && end.day && end.day < start.day) {
      return `${endLabel} không thể nhỏ hơn ${startLabel.toLowerCase()}`;
    }
  }

  return null;
}

export function validateOptionalHttpsUrl(
  raw: string,
  label = 'Liên kết ảnh',
): {
  error?: string;
  url: null | string;
} {
  const trimmed = raw.trim();
  if (!trimmed) return { url: null };
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { url: null, error: `${label} phải bắt đầu bằng https://` };
    }
    return { url: trimmed };
  } catch {
    return { url: null, error: `${label} không đúng định dạng URL` };
  }
}
