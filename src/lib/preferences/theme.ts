export const THEME_MODE_OPTIONS = [
  { label: 'Sáng', value: 'light' },
  { label: 'Tối', value: 'dark' },
  { value: 'system', label: 'Theo thiết bị' },
] as const;

export const THEME_MODE_VALUES = THEME_MODE_OPTIONS.map((o) => o.value);
export type ThemeMode = (typeof THEME_MODE_VALUES)[number];
export type ResolvedThemeMode = 'dark' | 'light';

// --- generated:themePresets:start ---

export const THEME_PRESET_OPTIONS = [
  {
    value: 'default',
    label: 'Gia phả truyền thống',
    primary: {
      dark: 'oklch(0.68 0.14 35)',
      light: 'oklch(0.44 0.145 27)',
    },
  },
  {
    value: 'brutalist',
    label: 'Cổ điển rõ nét',
    primary: {
      dark: 'oklch(0.7044 0.1872 23.1858)',
      light: 'oklch(0.6489 0.237 26.9728)',
    },
  },
  {
    value: 'soft-pop',
    label: 'Trang nhã dịu mắt',
    primary: {
      dark: 'oklch(0.6801 0.1583 276.9349)',
      light: 'oklch(0.5106 0.2301 276.9656)',
    },
  },
  {
    value: 'tangerine',
    label: 'Hổ phách ấm áp',
    primary: {
      dark: 'oklch(0.64 0.17 36.44)',
      light: 'oklch(0.64 0.17 36.44)',
    },
  },
] as const;

export const THEME_PRESET_VALUES = THEME_PRESET_OPTIONS.map((p) => p.value);

export type ThemePreset = (typeof THEME_PRESET_OPTIONS)[number]['value'];

// --- generated:themePresets:end ---
