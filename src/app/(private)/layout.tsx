import { ReactNode } from 'react';
import { cookies } from 'next/headers';

import { AppSidebar } from './_components/sidebar/app-sidebar';
import { PrivateHeader } from './_components/sidebar/private-header';
import { ChatCallProvider } from '@/components/chat/chat-call-provider';
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';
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
            <SidebarProvider
              defaultOpen={defaultOpen}
              className="has-data-[viewport-fit=true]:h-dvh has-data-[viewport-fit=true]:overflow-hidden"
            >
              <AppSidebar />
              <SidebarInset className="bg-surface has-data-[viewport-fit=true]:min-h-0 has-data-[viewport-fit=true]:overflow-hidden">
                <PrivateHeader />
                <NetworkStatusBanner />
                <div className="min-w-0 flex-1 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] has-data-[viewport-fit=true]:flex has-data-[viewport-fit=true]:min-h-0 has-data-[viewport-fit=true]:flex-col has-data-[viewport-fit=true]:overflow-hidden sm:p-4 sm:pb-[calc(1rem+env(safe-area-inset-bottom))] md:p-6 [html[data-content-layout=centered]_&]:mx-auto [html[data-content-layout=centered]_&]:w-full [html[data-content-layout=centered]_&]:max-w-6xl">
                  {children}
                </div>
              </SidebarInset>
            </SidebarProvider>
          </ChatCallProvider>
        </ChatSocketProvider>
      </ChatUnreadStoreProvider>
    </CurrentUserStoreProvider>
  );
}
