import vi from '@/i18n/locales/vi.json';
import type { I18nContextType } from '@/types/i18n';

const VIETNAMESE_I18N: I18nContextType = { t: vi };

export function useI18n(): I18nContextType {
  return VIETNAMESE_I18N;
}
