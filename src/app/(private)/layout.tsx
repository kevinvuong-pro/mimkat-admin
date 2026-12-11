import { ReactNode } from 'react';
import { cookies } from 'next/headers';

import { cn } from '@/lib/utils';
import { AppHeader } from './_components/sidebar/app-header';
import { AppSidebar } from './_components/sidebar/app-sidebar';
import { ChatCallProvider } from '@/components/chat/chat-call-provider';
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';
import { MobileBottomNav } from './_components/sidebar/mobile-bottom-nav';
import { PushTokenSync } from '@/components/notifications/push-token-sync';
import { ChatSocketProvider } from '@/components/chat/chat-socket-provider';
import { NetworkStatusBanner } from '@/components/pwa/network-status-banner';
import { ChatRealtimeListener } from '@/components/chat/chat-realtime-listener';
import { ChatUnreadStoreProvider } from '@/stores/chat-unread/chat-unread-provider';
import { CurrentUserStoreProvider } from '@/stores/current-user/current-user-provider';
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
                <AppHeader />
                <NetworkStatusBanner />
                <main className="min-w-0 flex-1 p-3 pb-[calc(4.5rem+env(safe-area-inset-bottom))] sm:p-4 sm:pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:p-6 md:pb-6">
                  {children}
                </main>
              </SidebarInset>
              <MobileBottomNav />
            </SidebarProvider>
          </ChatCallProvider>
        </ChatSocketProvider>
      </ChatUnreadStoreProvider>
    </CurrentUserStoreProvider>
  );
}
