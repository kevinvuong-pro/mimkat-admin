import {
  NAVBAR_STYLE_VALUES,
  CONTENT_LAYOUT_VALUES,
  SIDEBAR_VARIANT_VALUES,
  SIDEBAR_COLLAPSIBLE_VALUES,
} from '@/lib/preferences/layout';
import { fontOptions } from '@/lib/fonts/font-options';
import { THEME_MODE_VALUES, THEME_PRESET_VALUES } from '@/lib/preferences/theme';
import { PREFERENCE_DEFAULTS, PREFERENCE_PERSISTENCE } from '@/lib/preferences/preferences-config';

export function ThemeBootScript() {
  const persistence = JSON.stringify({
    font: PREFERENCE_PERSISTENCE.font,
    theme_mode: PREFERENCE_PERSISTENCE.theme_mode,
    navbar_style: PREFERENCE_PERSISTENCE.navbar_style,
    theme_preset: PREFERENCE_PERSISTENCE.theme_preset,
    content_layout: PREFERENCE_PERSISTENCE.content_layout,
    sidebar_variant: PREFERENCE_PERSISTENCE.sidebar_variant,
    sidebar_collapsible: PREFERENCE_PERSISTENCE.sidebar_collapsible,
  });

  const defaults = JSON.stringify({
    font: PREFERENCE_DEFAULTS.font,
    theme_mode: PREFERENCE_DEFAULTS.theme_mode,
    navbar_style: PREFERENCE_DEFAULTS.navbar_style,
    theme_preset: PREFERENCE_DEFAULTS.theme_preset,
    content_layout: PREFERENCE_DEFAULTS.content_layout,
    sidebar_variant: PREFERENCE_DEFAULTS.sidebar_variant,
    sidebar_collapsible: PREFERENCE_DEFAULTS.sidebar_collapsible,
  });

  const allowed = JSON.stringify({
    theme_mode: THEME_MODE_VALUES,
    navbar_style: NAVBAR_STYLE_VALUES,
    theme_preset: THEME_PRESET_VALUES,
    content_layout: CONTENT_LAYOUT_VALUES,
    font: fontOptions.map(({ key }) => key),
    sidebar_variant: SIDEBAR_VARIANT_VALUES,
    sidebar_collapsible: SIDEBAR_COLLAPSIBLE_VALUES,
  });

  const code = `
    (function () {
      try {
        var root = document.documentElement;
        var PERSISTENCE = ${persistence};
        var DEFAULTS = ${defaults};
        var ALLOWED = ${allowed};

        function readCookie(name) {
          var prefix = name + "=";
          var match = document.cookie.split("; ").find(function(c) {
            return c.startsWith(prefix);
          });
          if (!match) return null;
          try {
            return decodeURIComponent(match.slice(prefix.length));
          } catch (e) {
            return null;
          }
        }

        function readLocal(name) {
          try {
            return window.localStorage.getItem(name);
          } catch (e) {
            return null;
          }
        }

        function readPreference(key, fallback) {
          var mode = PERSISTENCE[key];
          var value = null;

          if (mode === "localStorage") {
            value = readLocal(key);
          }

          if (!value && mode === "client-cookie") {
            value = readCookie(key);
          }

          if (!value || typeof value !== "string") {
            return fallback;
          }

          var validValues = ALLOWED[key];
          if (validValues && validValues.indexOf(value) === -1) {
            return fallback;
          }

          return value;
        }

        var mode = readPreference("theme_mode", DEFAULTS.theme_mode);
        var preset = readPreference("theme_preset", DEFAULTS.theme_preset);
        var font = readPreference("font", DEFAULTS.font);
        var contentLayout = readPreference("content_layout", DEFAULTS.content_layout);
        var navbarStyle = readPreference("navbar_style", DEFAULTS.navbar_style);
        var sidebarVariant = readPreference("sidebar_variant", DEFAULTS.sidebar_variant);
        var sidebarCollapsible = readPreference("sidebar_collapsible", DEFAULTS.sidebar_collapsible);

        var resolvedMode =
          mode === "system" && window.matchMedia
            ? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")
            : mode;

        root.classList.toggle("dark", resolvedMode === "dark");
        root.setAttribute("data-theme-mode", mode);
        root.setAttribute("data-theme-preset", preset);
        root.setAttribute("data-font", font);
        root.setAttribute("data-content-layout", contentLayout);
        root.setAttribute("data-navbar-style", navbarStyle);
        root.setAttribute("data-sidebar-variant", sidebarVariant);
        root.setAttribute("data-sidebar-collapsible", sidebarCollapsible);

        root.style.colorScheme = resolvedMode === "dark" ? "dark" : "light";

        var isPwa =
          (window.matchMedia &&
            (window.matchMedia("(display-mode: standalone)").matches ||
              window.matchMedia("(display-mode: fullscreen)").matches ||
              window.matchMedia("(display-mode: minimal-ui)").matches ||
              window.matchMedia("(display-mode: window-controls-overlay)").matches)) ||
          Boolean(window.navigator && window.navigator.standalone) ||
          (document.referrer && document.referrer.indexOf("android-app://") === 0);
        if (isPwa) {
          root.setAttribute("data-pwa", "true");
        }

      } catch (e) {
        console.warn("ThemeBootScript error:", e);
      }
    })();
  `;

  /* biome-ignore lint/security/noDangerouslySetInnerHtml: required for pre-hydration boot script */
  return <script dangerouslySetInnerHTML={{ __html: code }} />;
}
