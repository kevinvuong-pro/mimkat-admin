'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useShallow } from 'zustand/react/shallow';
import { Bell, Monitor, ShieldCheck, MessageCircle, LayoutDashboard } from 'lucide-react';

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

  const notificationUnreadCount = useChatUnreadStore((state) => state.notificationUnreadCount);
  const unreadConversationCount = useChatUnreadStore((state) => state.unreadConversationCount);

  const permissions = currentPermissions ?? [];

  const formatBadgeCount = (count: number) => (count > 99 ? '99+' : count);

  const workspaceItems = [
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
  ];

  const adminItems = [
    ...(hasPermission(permissions, 'roles', 'read')
      ? [
          {
            icon: ShieldCheck,
            url: '/access-control',
            title: t.sidebar.accessControl,
          },
        ]
      : []),
    {
      icon: Monitor,
      url: '/sessions',
      title: t.home.sessions,
    },
  ];

  return (
    <Sidebar {...props} variant={sidebarVariant} collapsible={sidebarCollapsible}>
      <SidebarHeader className="pt-safe">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild size="lg" className="gap-2.5">
              <Link href="/home" prefetch={false}>
                <div className="bg-primary/10 ring-primary/15 flex size-8 shrink-0 items-center justify-center rounded-lg ring-1">
                  <Image
                    width={20}
                    height={20}
                    alt="Mimkat"
                    src="/images/logo.png"
                    className="size-5 shrink-0 object-contain"
                  />
                </div>
                <div className="grid flex-1 text-left leading-tight">
                  <span className="truncate text-sm font-semibold tracking-tight">
                    Mimkat Admin
                  </span>
                  <span className="text-muted-foreground truncate text-[11px]">
                    {t.shell.workspace}
                  </span>
                </div>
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
              items: workspaceItems,
              label: t.shell.workspace,
            },
            {
              id: 2,
              items: adminItems,
              label: t.shell.administration,
            },
          ]}
        />
      </SidebarContent>
      <SidebarFooter className="pb-safe">
        <NavUser />
      </SidebarFooter>
    </Sidebar>
  );
}
