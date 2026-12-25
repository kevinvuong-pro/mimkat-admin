import type vi from '@/i18n/locales/vi.json';

export type Messages = typeof vi;

export interface I18nContextType {
  t: Messages;
}
