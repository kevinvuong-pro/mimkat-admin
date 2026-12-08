'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useShallow } from 'zustand/react/shallow';
import { Bell, ShieldCheck, MessageCircle, LayoutDashboard } from 'lucide-react';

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
import { useI18n } from '@/providers/i18n-provider';
import { hasPermission } from '@/lib/auth/permissions';
import { useChatUnreadStore } from '@/stores/chat-unread/chat-unread-provider';
import { usePreferencesStore } from '@/stores/preferences/preferences-provider';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const { t } = useI18n();

  const { sidebarVariant, sidebarCollapsible } = usePreferencesStore(
    useShallow((s) => ({
      sidebarVariant: s.sidebarVariant,
      sidebarCollapsible: s.sidebarCollapsible,
    })),
  );

  const currentPermissions = useCurrentUserStore((state) => state.currentUser?.permissions);

  const unreadConversationCount = useChatUnreadStore((state) => state.unreadConversationCount);
  const notificationUnreadCount = useChatUnreadStore((state) => state.notificationUnreadCount);

  const permissions = currentPermissions ?? [];

  const formatBadgeCount = (count: number) => (count > 99 ? '99+' : count);

  return (
    <Sidebar {...props} variant={sidebarVariant} collapsible={sidebarCollapsible}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild>
              <Link href="/home" prefetch={false}>
                <Image
                  width={20}
                  height={20}
                  alt="Mimkat"
                  src="/images/logo.png"
                  className="size-5 shrink-0 rounded-sm object-contain"
                />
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
              label: t.sidebar.dashboards,
              items: [
                {
                  url: '/home',
                  icon: LayoutDashboard,
                  title: t.sidebar.home,
                },
                ...(hasPermission(permissions, 'chat', 'read')
                  ? [
                      {
                        url: '/messages',
                        icon: MessageCircle,
                        title: t.sidebar.messages,
                        badge:
                          unreadConversationCount > 0 ? (
                            <Badge
                              variant="destructive"
                              className="h-5 min-w-5 px-1.5 text-[11px] tabular-nums"
                            >
                              {formatBadgeCount(unreadConversationCount)}
                            </Badge>
                          ) : undefined,
                      },
                    ]
                  : []),
                ...(hasPermission(permissions, 'notifications', 'read')
                  ? [
                      {
                        icon: Bell,
                        url: '/notifications',
                        title: t.sidebar.notifications,
                        badge:
                          notificationUnreadCount > 0 ? (
                            <Badge
                              variant="destructive"
                              className="h-5 min-w-5 px-1.5 text-[11px] tabular-nums"
                            >
                              {formatBadgeCount(notificationUnreadCount)}
                            </Badge>
                          ) : undefined,
                      },
                    ]
                  : []),
                ...(hasPermission(permissions, 'roles', 'read')
                  ? [
                      {
                        icon: ShieldCheck,
                        url: '/access-control',
                        title: t.sidebar.accessControl,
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
