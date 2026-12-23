import { ReactNode } from 'react';
import type { Metadata, Viewport } from 'next';

import './globals.css';
import { fontVars } from '@/lib/fonts/registry';
import { Toaster } from '@/components/ui/sonner';
import { ZoomGuard } from '@/components/pwa/zoom-guard';
import { I18nProvider } from '@/providers/i18n-provider';
import { QueryProvider } from '@/providers/query-provider';
import { PwaServiceWorker } from '@/components/pwa/pwa-service-worker';
import { PREFERENCE_DEFAULTS } from '@/lib/preferences/preferences-config';
import { ThemeBootScript } from '@/components/preferences/theme-boot-script';
import { PreferencesStoreProvider } from '@/stores/preferences/preferences-provider';

export const viewport: Viewport = {
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
  width: 'device-width',
  themeColor: [
    { color: '#2563eb', media: '(prefers-color-scheme: light)' },
    { color: '#2563eb', media: '(prefers-color-scheme: dark)' },
  ],
};

export const metadata: Metadata = {
  manifest: '/manifest.webmanifest',
  icons: { icon: '/images/logo.png', apple: '/images/icon-192.png' },
  appleWebApp: { capable: true, title: 'Gia Pha Admin', statusBarStyle: 'default' },
  description:
    'Gia Pha Admin — Enterprise workspace for realtime messaging, notifications, session security, and role-based access control.',
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  const {
    font,
    theme_mode,
    navbar_style,
    theme_preset,
    content_layout,
    sidebar_variant,
    sidebar_collapsible,
  } = PREFERENCE_DEFAULTS;

  return (
    <html
      lang="en"
      data-font={font}
      className={fontVars}
      suppressHydrationWarning
      data-theme-mode={theme_mode}
      data-navbar-style={navbar_style}
      data-theme-preset={theme_preset}
      data-content-layout={content_layout}
      data-sidebar-variant={sidebar_variant}
      data-sidebar-collapsible={sidebar_collapsible}
    >
      <head>
        <title>Gia Pha Admin</title>
        {/* Applies theme and layout preferences on load to avoid flicker and unnecessary server rerenders. */}
        <ThemeBootScript />
      </head>
      <body className="min-h-dvh antialiased">
        <PreferencesStoreProvider
          font={font}
          themeMode={theme_mode}
          navbarStyle={navbar_style}
          themePreset={theme_preset}
          contentLayout={content_layout}
          sidebarVariant={sidebar_variant}
          sidebarCollapsible={sidebar_collapsible}
        >
          <QueryProvider>
            <I18nProvider>
              {children}
              <Toaster position="top-center" />
              <PwaServiceWorker />
              <ZoomGuard />
            </I18nProvider>
          </QueryProvider>
        </PreferencesStoreProvider>
      </body>
    </html>
  );
}
