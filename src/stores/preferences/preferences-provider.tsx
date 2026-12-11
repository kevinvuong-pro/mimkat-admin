'use client';

import { StoreApi, useStore } from 'zustand';
import { useRef, useState, useEffect, useContext, createContext } from 'react';

import {
  NAVBAR_STYLE_VALUES,
  CONTENT_LAYOUT_VALUES,
  SIDEBAR_VARIANT_VALUES,
  SIDEBAR_COLLAPSIBLE_VALUES,
} from '@/lib/preferences/layout';
import { FontKey, fontOptions } from '@/lib/fonts/font-options';
import { THEME_MODE_VALUES, THEME_PRESET_VALUES } from '@/lib/preferences/theme';
import { type PreferencesState, createPreferencesStore } from './preferences-store';
import { applyThemeMode, subscribeToSystemTheme } from '@/lib/preferences/theme-utils';

const PreferencesStoreContext = createContext<null | StoreApi<PreferencesState>>(null);

function getSafeValue<T extends string>(raw: null | string, allowed: readonly T[]): T | undefined {
  if (!raw) return undefined;
  return allowed.includes(raw as T) ? (raw as T) : undefined;
}

function readDomState(): Partial<PreferencesState> {
  const root = document.documentElement;

  const resolvedMode = root.classList.contains('dark') ? 'dark' : 'light';
  const themeModeAttr = getSafeValue(root.getAttribute('data-theme-mode'), THEME_MODE_VALUES);

  return {
    resolvedThemeMode: resolvedMode,
    themeMode: themeModeAttr ?? resolvedMode,
    navbarStyle: getSafeValue(root.getAttribute('data-navbar-style'), NAVBAR_STYLE_VALUES),
    themePreset: getSafeValue(root.getAttribute('data-theme-preset'), THEME_PRESET_VALUES),
    contentLayout: getSafeValue(root.getAttribute('data-content-layout'), CONTENT_LAYOUT_VALUES),
    sidebarVariant: getSafeValue(root.getAttribute('data-sidebar-variant'), SIDEBAR_VARIANT_VALUES),
    font: getSafeValue(
      root.getAttribute('data-font'),
      fontOptions.map(({ key }) => key) as FontKey[],
    ),
    sidebarCollapsible: getSafeValue(
      root.getAttribute('data-sidebar-collapsible'),
      SIDEBAR_COLLAPSIBLE_VALUES,
    ),
  };
}

export const PreferencesStoreProvider = ({
  font,
  children,
  themeMode,
  navbarStyle,
  themePreset,
  contentLayout,
  sidebarVariant,
  sidebarCollapsible,
}: {
  children: React.ReactNode;
  font: PreferencesState['font'];
  themeMode: PreferencesState['themeMode'];
  navbarStyle: PreferencesState['navbarStyle'];
  themePreset: PreferencesState['themePreset'];
  contentLayout: PreferencesState['contentLayout'];
  sidebarVariant?: PreferencesState['sidebarVariant'];
  sidebarCollapsible?: PreferencesState['sidebarCollapsible'];
}) => {
  const [store] = useState<StoreApi<PreferencesState>>(() =>
    createPreferencesStore({
      font,
      themeMode,
      navbarStyle,
      themePreset,
      contentLayout,
      sidebarVariant,
      sidebarCollapsible,
    }),
  );

  const domSnapshotRef = useRef<Partial<null | PreferencesState>>(null);

  useEffect(() => {
    const domState = readDomState();
    const definedDomState = Object.fromEntries(
      Object.entries(domState).filter(([, value]) => value !== undefined),
    ) as Partial<PreferencesState>;
    domSnapshotRef.current = definedDomState;

    store.setState((prev) => ({
      ...prev,
      ...definedDomState,
      isSynced: true,
    }));
  }, [store]);
  useEffect(() => {
    let unsubscribeMedia: undefined | (() => void);

    const applyFromMode = (mode: PreferencesState['themeMode']) => {
      unsubscribeMedia?.();
      const resolved = applyThemeMode(mode);
      store.setState((prev) => ({ ...prev, resolvedThemeMode: resolved }));

      if (mode === 'system') {
        unsubscribeMedia = subscribeToSystemTheme(() => {
          const next = applyThemeMode('system');
          store.setState((prev) => ({ ...prev, resolvedThemeMode: next }));
        });
      }
    };

    const startMode = domSnapshotRef.current?.themeMode ?? store.getState().themeMode;
    applyFromMode(startMode);

    const unsubscribeStore = store.subscribe((s, p) => {
      if (s.themeMode !== p.themeMode) applyFromMode(s.themeMode);
    });

    return () => {
      unsubscribeMedia?.();
      unsubscribeStore();
    };
  }, [store]);

  return (
    <PreferencesStoreContext.Provider value={store}>{children}</PreferencesStoreContext.Provider>
  );
};

export const usePreferencesStore = <T,>(selector: (state: PreferencesState) => T): T => {
  const store = useContext(PreferencesStoreContext);

  if (!store) throw new Error('Missing PreferencesStoreProvider');
  return useStore(store, selector);
};
