import { ReactNode } from 'react';
import type { Metadata, Viewport } from 'next';

import './globals.css';
import { fontVars } from '@/lib/fonts/registry';
import { Toaster } from '@/components/ui/sonner';
import { QueryProvider } from '@/providers/query-provider';
import { PwaServiceWorker } from '@/components/pwa/pwa-service-worker';
import { PREFERENCE_DEFAULTS } from '@/lib/preferences/preferences-config';
import { ThemeBootScript } from '@/components/preferences/theme-boot-script';
import { PreferencesStoreProvider } from '@/stores/preferences/preferences-provider';

export const viewport: Viewport = {
  initialScale: 1,
  userScalable: true,
  viewportFit: 'cover',
  width: 'device-width',
  themeColor: [
    { color: '#8b261d', media: '(prefers-color-scheme: light)' },
    { color: '#5c1913', media: '(prefers-color-scheme: dark)' },
  ],
};

export const metadata: Metadata = {
  manifest: '/manifest.webmanifest',
  icons: { icon: '/images/logo.png', apple: '/images/icon-192.png' },
  appleWebApp: { capable: true, title: 'Gia Phả Việt', statusBarStyle: 'default' },
  description:
    'Gia Phả Việt — Nền tảng lưu giữ sổ gia phả đa dòng họ, phả đồ truyền thống, kết nối nội – ngoại và tra cứu vai vế Việt Nam.',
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
      lang="vi"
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
        <title>Gia Phả Việt — Hệ thống Quản lý Gia phả Dòng họ</title>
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
            {children}
            <Toaster position="top-center" />
            <PwaServiceWorker />
          </QueryProvider>
        </PreferencesStoreProvider>
      </body>
    </html>
  );
}
