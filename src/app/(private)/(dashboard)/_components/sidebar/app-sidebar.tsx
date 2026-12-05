'use client';

import Link from 'next/link';
import { useShallow } from 'zustand/react/shallow';
import { Bell, Command, ChartBar, ShieldCheck, MessageCircle, LayoutDashboard } from 'lucide-react';

import {
  Sidebar,
  SidebarMenu,
  SidebarFooter,
  SidebarHeader,
  SidebarContent,
  SidebarMenuItem,
  SidebarMenuButton,
} from '@/components/ui/sidebar';
import { NavMain } from './nav-main';
import { NavUser } from './nav-user';
import { Badge } from '@/components/ui/badge';
import { hasPermission } from '@/lib/auth/permissions';
import { useChatUnreadStore } from '@/stores/chat-unread/chat-unread-provider';
import { usePreferencesStore } from '@/stores/preferences/preferences-provider';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const { sidebarVariant, sidebarCollapsible } = usePreferencesStore(
    useShallow((s) => ({
      sidebarVariant: s.sidebarVariant,
      sidebarCollapsible: s.sidebarCollapsible,
    })),
  );
  const permissions = useCurrentUserStore((state) => state.currentUser?.permissions ?? []);
  const unreadConversationCount = useChatUnreadStore((state) => state.unreadConversationCount);
  const notificationUnreadCount = useChatUnreadStore((state) => state.notificationUnreadCount);

  return (
    <Sidebar {...props} variant={sidebarVariant} collapsible={sidebarCollapsible}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild>
              <Link prefetch={false} href="/home">
                <Command />
                <span className="text-base font-semibold">Mimkat Admin</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain
          items={[
            {
              id: 1,
              label: 'Dashboards',
              items: [
                {
                  url: '/home',
                  title: 'Home',
                  icon: LayoutDashboard,
                },
                {
                  icon: ChartBar,
                  url: '/page-1',
                  title: 'Page 1',
                },
                {
                  icon: ChartBar,
                  url: '/page-2',
                  title: 'Page 2',
                },
                ...(hasPermission(permissions, 'chat', 'read')
                  ? [
                      {
                        url: '/messages',
                        title: 'Messages',
                        icon: MessageCircle,
                        badge:
                          unreadConversationCount > 0 ? (
                            <Badge variant="destructive">{unreadConversationCount}</Badge>
                          ) : undefined,
                      },
                    ]
                  : []),
                ...(hasPermission(permissions, 'notifications', 'read')
                  ? [
                      {
                        icon: Bell,
                        url: '/notifications',
                        title: 'Notifications',
                        badge:
                          notificationUnreadCount > 0 ? (
                            <Badge variant="destructive">{notificationUnreadCount}</Badge>
                          ) : undefined,
                      },
                    ]
                  : []),
                ...(hasPermission(permissions, 'roles', 'read')
                  ? [
                      {
                        icon: ShieldCheck,
                        url: '/access-control',
                        title: 'Access control',
                      },
                    ]
                  : []),
              ],
            },
          ]}
        />
      </SidebarContent>
      <SidebarFooter>
        <NavUser />
      </SidebarFooter>
    </Sidebar>
  );
}
