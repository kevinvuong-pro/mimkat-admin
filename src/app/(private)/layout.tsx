import Link from 'next/link';
import { ReactNode } from 'react';
import { cookies } from 'next/headers';
import { Monitor, LayoutDashboard } from 'lucide-react';

import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { AppSidebar } from './_components/sidebar/app-sidebar';
import { LayoutControls } from './_components/sidebar/layout-controls';
import { ChatCallProvider } from '@/components/chat/chat-call-provider';
import { PushTokenSync } from '@/components/notifications/push-token-sync';
import { ChatSocketProvider } from '@/components/chat/chat-socket-provider';
import { MobileProfileLink } from '@/components/profile/mobile-profile-link';
import { NetworkStatusBanner } from '@/components/pwa/network-status-banner';
import { ChatRealtimeListener } from '@/components/chat/chat-realtime-listener';
import { ChatUnreadStoreProvider } from '@/stores/chat-unread/chat-unread-provider';
import { CurrentUserStoreProvider } from '@/stores/current-user/current-user-provider';
import { SidebarInset, SidebarTrigger, SidebarProvider } from '@/components/ui/sidebar';
import { SessionLocationCapture } from '@/components/session-location/session-location-capture';

export default async function Layout({ children }: Readonly<{ children: ReactNode }>) {
  const cookieStore = await cookies();

  const defaultOpen = cookieStore.get('sidebar_state')?.value !== 'false';

  return (
    <CurrentUserStoreProvider>
      <ChatUnreadStoreProvider>
        <ChatSocketProvider>
          <ChatCallProvider>
            <ChatRealtimeListener />
            <SessionLocationCapture />
            <PushTokenSync />
            <SidebarProvider defaultOpen={defaultOpen}>
              <AppSidebar />
              <SidebarInset
                className={cn(
                  '[html[data-content-layout=centered]_&]:mx-auto! [html[data-content-layout=centered]_&]:max-w-screen-2xl!',
                  // Adds right margin for inset sidebar in centered layout up to 113rem.
                  // On wider screens with collapsed sidebar, removes margin and sets margin auto for alignment.
                  'max-[113rem]:peer-data-[variant=inset]:mr-2! min-[101rem]:peer-data-[variant=inset]:peer-data-[state=collapsed]:mr-auto!',
                )}
              >
                <header
                  className={cn(
                    'flex h-12 shrink-0 items-center gap-2 border-b transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12',
                    // Handle sticky navbar style with conditional classes so blur, background, z-index, and rounded corners remain consistent across all SidebarVariant layouts.
                    '[html[data-navbar-style=sticky]_&]:bg-background/50 [html[data-navbar-style=sticky]_&]:sticky [html[data-navbar-style=sticky]_&]:top-0 [html[data-navbar-style=sticky]_&]:z-50 [html[data-navbar-style=sticky]_&]:overflow-hidden [html[data-navbar-style=sticky]_&]:rounded-t-[inherit] [html[data-navbar-style=sticky]_&]:backdrop-blur-md',
                  )}
                >
                  <div className="relative flex w-full items-center justify-between px-3 sm:px-4 lg:px-6">
                    <div className="flex items-center gap-1 lg:gap-2">
                      <SidebarTrigger className="-ml-1" />
                    </div>
                    <div className="flex flex-1 items-center justify-evenly md:hidden">
                      <Button asChild size="icon-sm" variant="ghost">
                        <Link href="/home" prefetch={false} aria-label="Home">
                          <LayoutDashboard />
                        </Link>
                      </Button>
                      <Button asChild size="icon-sm" variant="ghost">
                        <Link href="/sessions" prefetch={false} aria-label="Sessions">
                          <Monitor />
                        </Link>
                      </Button>
                      <MobileProfileLink />
                    </div>
                    <div className="flex items-center gap-2">
                      <LayoutControls />
                    </div>
                  </div>
                </header>
                <NetworkStatusBanner />
                <main className="min-w-0 flex-1 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:p-4 sm:pb-[calc(1rem+env(safe-area-inset-bottom))] md:p-6">
                  {children}
                </main>
              </SidebarInset>
            </SidebarProvider>
          </ChatCallProvider>
        </ChatSocketProvider>
      </ChatUnreadStoreProvider>
    </CurrentUserStoreProvider>
  );
}
