'use client';

import { Settings } from 'lucide-react';

import {
  Select,
  SelectItem,
  SelectValue,
  SelectContent,
  SelectTrigger,
} from '@/components/ui/select';
import type {
  NavbarStyle,
  ContentLayout,
  SidebarVariant,
  SidebarCollapsible,
} from '@/lib/preferences/layout';
import {
  applyFont,
  applyNavbarStyle,
  applyContentLayout,
  applySidebarVariant,
  applySidebarCollapsible,
} from '@/lib/preferences/layout-utils';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { useIsMobile } from '@/hooks/use-mobile';
import { FontKey, fontOptions } from '@/lib/fonts/font-options';
import { applyThemePreset } from '@/lib/preferences/theme-utils';
import { useI18n, getInitialLocale } from '@/providers/i18n-provider';
import { persistPreference } from '@/lib/preferences/preferences-storage';
import { PREFERENCE_DEFAULTS } from '@/lib/preferences/preferences-config';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { usePreferencesStore } from '@/stores/preferences/preferences-provider';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ThemeMode, ThemePreset, THEME_PRESET_OPTIONS } from '@/lib/preferences/theme';

export function LayoutControls() {
  const isMobile = useIsMobile();

  const { t, locale, setLocale } = useI18n();

  const font = usePreferencesStore((s) => s.font);
  const setFont = usePreferencesStore((s) => s.setFont);
  const themeMode = usePreferencesStore((s) => s.themeMode);
  const variant = usePreferencesStore((s) => s.sidebarVariant);
  const navbarStyle = usePreferencesStore((s) => s.navbarStyle);
  const themePreset = usePreferencesStore((s) => s.themePreset);
  const setThemeMode = usePreferencesStore((s) => s.setThemeMode);
  const contentLayout = usePreferencesStore((s) => s.contentLayout);
  const setNavbarStyle = usePreferencesStore((s) => s.setNavbarStyle);
  const setThemePreset = usePreferencesStore((s) => s.setThemePreset);
  const collapsible = usePreferencesStore((s) => s.sidebarCollapsible);
  const setContentLayout = usePreferencesStore((s) => s.setContentLayout);
  const resolvedThemeMode = usePreferencesStore((s) => s.resolvedThemeMode);
  const setSidebarVariant = usePreferencesStore((s) => s.setSidebarVariant);
  const setSidebarCollapsible = usePreferencesStore((s) => s.setSidebarCollapsible);

  const onThemePresetChange = async (preset: '' | ThemePreset) => {
    if (!preset) return;
    applyThemePreset(preset);
    setThemePreset(preset);
    persistPreference('theme_preset', preset);
  };

  const onThemeModeChange = async (mode: '' | ThemeMode) => {
    if (!mode) return;
    setThemeMode(mode);
    persistPreference('theme_mode', mode);
  };

  const onContentLayoutChange = async (layout: '' | ContentLayout) => {
    if (!layout) return;
    applyContentLayout(layout);
    setContentLayout(layout);
    persistPreference('content_layout', layout);
  };

  const onNavbarStyleChange = async (style: '' | NavbarStyle) => {
    if (!style) return;
    applyNavbarStyle(style);
    setNavbarStyle(style);
    persistPreference('navbar_style', style);
  };

  const onSidebarStyleChange = async (value: '' | SidebarVariant) => {
    if (!value) return;
    setSidebarVariant(value);
    applySidebarVariant(value);
    persistPreference('sidebar_variant', value);
  };

  const onSidebarCollapseModeChange = async (value: '' | SidebarCollapsible) => {
    if (!value) return;
    setSidebarCollapsible(value);
    applySidebarCollapsible(value);
    persistPreference('sidebar_collapsible', value);
  };

  const onFontChange = async (value: '' | FontKey) => {
    if (!value) return;
    applyFont(value);
    setFont(value);
    persistPreference('font', value);
  };

  const handleRestore = () => {
    onFontChange(PREFERENCE_DEFAULTS.font);
    onThemeModeChange(PREFERENCE_DEFAULTS.theme_mode);
    onNavbarStyleChange(PREFERENCE_DEFAULTS.navbar_style);
    onThemePresetChange(PREFERENCE_DEFAULTS.theme_preset);
    onContentLayoutChange(PREFERENCE_DEFAULTS.content_layout);
    onSidebarStyleChange(PREFERENCE_DEFAULTS.sidebar_variant);
    onSidebarCollapseModeChange(PREFERENCE_DEFAULTS.sidebar_collapsible);
    try {
      localStorage.removeItem('locale');
    } catch {
      // Ignore storage access errors
    }

    setLocale(getInitialLocale());
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button size="icon-sm" variant="ghost" aria-label={t.preferences.title}>
          <Settings />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="max-h-[calc(100dvh-4.5rem)] w-72 overflow-y-auto sm:w-80"
      >
        <div className="flex flex-col gap-5">
          <div className="space-y-1.5">
            <h4 className="text-sm leading-none font-medium">{t.preferences.title}</h4>
            <p className="text-muted-foreground text-xs">{t.preferences.description}</p>
          </div>
          <div className="space-y-3 **:data-[slot=toggle-group]:w-full **:data-[slot=toggle-group-item]:flex-1 **:data-[slot=toggle-group-item]:text-xs">
            <div className="space-y-1">
              <Label className="text-xs font-medium">{t.preferences.themePreset}</Label>
              <Select value={themePreset} onValueChange={onThemePresetChange}>
                <SelectTrigger size="sm" className="w-full text-xs">
                  <SelectValue placeholder={t.preferences.presetPlaceholder} />
                </SelectTrigger>
                <SelectContent>
                  {THEME_PRESET_OPTIONS.map((preset) => (
                    <SelectItem key={preset.value} className="text-xs" value={preset.value}>
                      <span
                        className="size-2.5 rounded-full"
                        style={{
                          backgroundColor:
                            (resolvedThemeMode ?? 'light') === 'dark'
                              ? preset.primary.dark
                              : preset.primary.light,
                        }}
                      />
                      {preset.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-medium">{t.preferences.fonts}</Label>
              <Select value={font} onValueChange={onFontChange}>
                <SelectTrigger size="sm" className="w-full text-xs">
                  <SelectValue placeholder={t.preferences.selectFont} />
                </SelectTrigger>
                <SelectContent>
                  {fontOptions.map((font) => (
                    <SelectItem key={font.key} value={font.key} className="text-xs">
                      {font.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-medium">{t.preferences.themeMode}</Label>
              <ToggleGroup
                size="sm"
                type="single"
                value={themeMode}
                variant="outline"
                onValueChange={onThemeModeChange}
              >
                <ToggleGroupItem value="light" aria-label={t.home.light}>
                  {t.home.light}
                </ToggleGroupItem>
                <ToggleGroupItem value="dark" aria-label={t.home.dark}>
                  {t.home.dark}
                </ToggleGroupItem>
                <ToggleGroupItem value="system" aria-label={t.home.system}>
                  {t.home.system}
                </ToggleGroupItem>
              </ToggleGroup>
            </div>

            {!isMobile && (
              <div className="space-y-1">
                <Label className="text-xs font-medium">{t.preferences.pageLayout}</Label>
                <ToggleGroup
                  size="sm"
                  type="single"
                  variant="outline"
                  value={contentLayout}
                  onValueChange={onContentLayoutChange}
                >
                  <ToggleGroupItem value="centered" aria-label={t.preferences.centered}>
                    {t.preferences.centered}
                  </ToggleGroupItem>
                  <ToggleGroupItem value="full-width" aria-label={t.preferences.fullWidth}>
                    {t.preferences.fullWidth}
                  </ToggleGroupItem>
                </ToggleGroup>
              </div>
            )}

            <div className="space-y-1">
              <Label className="text-xs font-medium">{t.preferences.navbarBehavior}</Label>
              <ToggleGroup
                size="sm"
                type="single"
                variant="outline"
                value={navbarStyle}
                onValueChange={onNavbarStyleChange}
              >
                <ToggleGroupItem value="sticky" aria-label={t.preferences.sticky}>
                  {t.preferences.sticky}
                </ToggleGroupItem>
                <ToggleGroupItem value="scroll" aria-label={t.preferences.scroll}>
                  {t.preferences.scroll}
                </ToggleGroupItem>
              </ToggleGroup>
            </div>

            {!isMobile && (
              <>
                <div className="space-y-1">
                  <Label className="text-xs font-medium">{t.preferences.sidebarStyle}</Label>
                  <ToggleGroup
                    size="sm"
                    type="single"
                    value={variant}
                    variant="outline"
                    onValueChange={onSidebarStyleChange}
                  >
                    <ToggleGroupItem value="inset" aria-label={t.preferences.inset}>
                      {t.preferences.inset}
                    </ToggleGroupItem>
                    <ToggleGroupItem value="sidebar" aria-label={t.preferences.sidebar}>
                      {t.preferences.sidebar}
                    </ToggleGroupItem>
                    <ToggleGroupItem value="floating" aria-label={t.preferences.floating}>
                      {t.preferences.floating}
                    </ToggleGroupItem>
                  </ToggleGroup>
                </div>

                <div className="space-y-1">
                  <Label className="text-xs font-medium">{t.preferences.sidebarCollapseMode}</Label>
                  <ToggleGroup
                    size="sm"
                    type="single"
                    variant="outline"
                    value={collapsible}
                    onValueChange={onSidebarCollapseModeChange}
                  >
                    <ToggleGroupItem value="icon" aria-label={t.preferences.icon}>
                      {t.preferences.icon}
                    </ToggleGroupItem>
                    <ToggleGroupItem value="offcanvas" aria-label={t.preferences.offcanvas}>
                      {t.preferences.offcanvas}
                    </ToggleGroupItem>
                  </ToggleGroup>
                </div>
              </>
            )}

            <div className="space-y-1">
              <Label className="text-xs font-medium">{t.home.language}</Label>
              <ToggleGroup
                size="sm"
                type="single"
                value={locale}
                variant="outline"
                onValueChange={(value) => {
                  if (!value) return;

                  setLocale(value as 'en' | 'vi');
                }}
              >
                <ToggleGroupItem value="en" aria-label={t.home.english}>
                  {t.home.english}
                </ToggleGroupItem>
                <ToggleGroupItem value="vi" aria-label={t.home.vietnamese}>
                  {t.home.vietnamese}
                </ToggleGroupItem>
              </ToggleGroup>
            </div>

            <Button
              size="sm"
              type="button"
              variant="outline"
              className="w-full"
              onClick={handleRestore}
            >
              {t.preferences.restoreDefaults}
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
