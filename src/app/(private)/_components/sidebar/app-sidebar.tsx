'use client';

import {
  Bell,
  Clock,
  Scale,
  Users,
  History,
  BookOpen,
  Calendar,
  UserPlus,
  FolderOpen,
  ShieldCheck,
  MessageCircle,
  ClipboardCheck,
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

  const giaphaItems = [
    ...(hasPermission(permissions, 'genealogies', 'read')
      ? [{ icon: BookOpen, title: 'Gia phả', url: '/genealogies' }]
      : []),
    ...(hasPermission(permissions, 'memberships', 'request') ||
    hasPermission(permissions, 'memberships', 'read')
      ? [{ icon: UserPlus, url: '/memberships', title: 'Thành viên & Gia nhập' }]
      : []),
    ...(hasPermission(permissions, 'persons', 'read')
      ? [{ icon: Users, url: '/persons', title: 'Hồ sơ cá nhân' }]
      : []),
    ...(hasPermission(permissions, 'kinship', 'read')
      ? [{ icon: Scale, url: '/kinship', title: 'Tra cứu vai vế' }]
      : []),
    ...(hasPermission(permissions, 'approvals', 'read')
      ? [{ url: '/approvals', title: 'Phê duyệt', icon: ClipboardCheck }]
      : []),
  ];

  const archiveAndEventItems = hasPermission(permissions, 'content', 'read')
    ? [
        { url: '/archive', icon: FolderOpen, title: 'Tài liệu & Lưu trữ' },
        { icon: Clock, url: '/timeline', title: 'Mốc lịch sử' },
        { icon: Calendar, url: '/events', title: 'Sự kiện & Giỗ tổ' },
      ]
    : [];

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
    ...(hasPermission(permissions, 'audit', 'read')
      ? [{ icon: History, url: '/audit-logs', title: 'Lịch sử thay đổi' }]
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
              items: workspaceItems,
              label: t.shell.workspace,
            },
            ...(giaphaItems.length > 0
              ? [
                  {
                    id: 2,
                    items: giaphaItems,
                    label: 'Quản lý gia phả',
                  },
                ]
              : []),
            ...(archiveAndEventItems.length > 0
              ? [
                  {
                    id: 3,
                    label: 'Tư liệu & Sự kiện',
                    items: archiveAndEventItems,
                  },
                ]
              : []),
            ...(adminItems.length > 0
              ? [
                  {
                    id: 4,
                    items: adminItems,
                    label: t.shell.administration,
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
