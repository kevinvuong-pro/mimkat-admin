'use client';

import {
  Bell,
  Compass,
  GitFork,
  ScrollText,
  ShieldCheck,
  MessageCircle,
  LayoutDashboard,
} from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { useShallow } from 'zustand/react/shallow';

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
import { useI18n } from '@/providers/i18n-provider';
import { UnreadBadge } from '@/components/ui/unread-badge';
import { hasPermission, canViewAccessControl } from '@/lib/auth/permissions';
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
  const canAccessControl = canViewAccessControl(permissions);

  const overviewItems = [
    {
      url: '/home',
      icon: LayoutDashboard,
      title: t.sidebar.overview,
    },
  ];

  const genealogyItems = [
    {
      icon: GitFork,
      url: '/genealogies',
      title: t.sidebar.genealogiesList,
    },
    {
      icon: Compass,
      url: '/discover',
      title: t.sidebar.discoverGenealogies,
    },
  ];

  const commItems = [
    ...(hasPermission(permissions, 'chat', 'read')
      ? [
          {
            url: '/messages',
            icon: MessageCircle,
            title: t.sidebar.messages,
            badge:
              unreadConversationCount > 0 ? (
                <UnreadBadge count={unreadConversationCount} />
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
                <UnreadBadge count={notificationUnreadCount} />
              ) : undefined,
          },
        ]
      : []),
  ];

  const canReadAudit = hasPermission(permissions, 'audit', 'read');

  const adminItems = [
    ...(canAccessControl
      ? [
          {
            icon: ShieldCheck,
            url: '/access-control',
            title: t.sidebar.accessControl,
          },
        ]
      : []),
    ...(canReadAudit
      ? [
          {
            icon: ScrollText,
            url: '/system-audit',
            title: t.sidebar.systemAudit,
          },
        ]
      : []),
  ];

  return (
    <Sidebar {...props} variant={sidebarVariant} collapsible={sidebarCollapsible}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild size="lg" className="gap-2.5">
              <Link href="/home" prefetch={false}>
                <div className="bg-primary/10 ring-primary/15 flex size-8 shrink-0 items-center justify-center rounded-lg ring-1">
                  <Image
                    width={20}
                    height={20}
                    alt="Gia Pha Admin"
                    src="/images/logo.png"
                    className="size-5 shrink-0 object-contain"
                  />
                </div>
                <div className="grid flex-1 text-left leading-tight">
                  <span className="truncate text-sm font-semibold tracking-tight">
                    {t.landing.brand}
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
              items: overviewItems,
              label: t.sidebar.overview,
            },
            {
              id: 2,
              items: genealogyItems,
              label: t.sidebar.genealogiesSection,
            },
            ...(commItems.length > 0
              ? [
                  {
                    id: 3,
                    items: commItems,
                    label: t.sidebar.communicationSection,
                  },
                ]
              : []),
            ...(adminItems.length > 0
              ? [
                  {
                    id: 4,
                    items: adminItems,
                    label: t.sidebar.systemSection,
                  },
                ]
              : []),
          ]}
        />
      </SidebarContent>
      <SidebarFooter>
        <NavUser />
      </SidebarFooter>
    </Sidebar>
  );
}
