'use client';

import {
  Bell,
  Boxes,
  Landmark,
  ArrowRight,
  ShieldCheck,
  ShoppingCart,
  MessageCircle,
  LayoutDashboard,
} from 'lucide-react';
import Link from 'next/link';

import { useI18n } from '@/providers/i18n-provider';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState } from '@/components/ui/state-display';
import { UnreadBadge } from '@/components/ui/unread-badge';
import { hasPermission, canViewAccessControl } from '@/lib/auth/permissions';
import { useChatUnreadStore } from '@/stores/chat-unread/chat-unread-provider';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';
import { Card, CardTitle, CardHeader, CardContent, CardDescription } from '@/components/ui/card';

export default function HomePage() {
  const { t } = useI18n();

  const currentUser = useCurrentUserStore((state) => state.currentUser);

  const notificationUnreadCount = useChatUnreadStore((state) => state.notificationUnreadCount);
  const unreadConversationCount = useChatUnreadStore((state) => state.unreadConversationCount);

  const permissions = currentUser?.permissions ?? [];
  const canReadChat = hasPermission(permissions, 'chat', 'read');
  const canAccessControl = canViewAccessControl(permissions);
  const canReadNotifications = hasPermission(permissions, 'notifications', 'read');

  const displayName =
    currentUser?.fullName ||
    currentUser?.username ||
    currentUser?.email ||
    t.accessControl.roleUser;

  const quickActions = [
    {
      badge: 0,
      icon: Boxes,
      href: '/erp/inventory',
      title: t.sidebar.inventory,
      description: t.home.inventoryDesc,
    },
    {
      badge: 0,
      icon: ShoppingCart,
      href: '/erp/orders',
      title: t.sidebar.orders,
      description: t.home.ordersDesc,
    },
    {
      badge: 0,
      icon: Landmark,
      href: '/erp/finance',
      title: t.sidebar.finance,
      description: t.home.financeDesc,
    },
    ...(canReadChat
      ? [
          {
            href: '/messages',
            icon: MessageCircle,
            title: t.sidebar.messages,
            badge: unreadConversationCount,
            description: t.home.messagesDesc,
          },
        ]
      : []),
    ...(canReadNotifications
      ? [
          {
            icon: Bell,
            href: '/notifications',
            badge: notificationUnreadCount,
            title: t.sidebar.notifications,
            description: t.home.notificationsDesc,
          },
        ]
      : []),
    ...(canAccessControl
      ? [
          {
            badge: 0,
            icon: ShieldCheck,
            href: '/access-control',
            title: t.sidebar.accessControl,
            description: t.home.accessControlDesc,
          },
        ]
      : []),
  ];

  return (
    <div className="@container/main flex min-w-0 flex-col gap-6">
      <PageHeader
        description={t.home.dashboardSubtitle}
        icon={<LayoutDashboard className="size-5" />}
        title={`${t.home.welcomeBack}, ${displayName}`}
      />

      {quickActions.length > 0 ? (
        <Card className="gap-0 overflow-hidden py-0">
          <CardHeader className="border-b px-5 py-4">
            <CardTitle className="text-base">{t.home.quickActions}</CardTitle>
            <CardDescription>{t.home.quickActionsDescription}</CardDescription>
          </CardHeader>
          <CardContent className="p-4 sm:p-5">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {quickActions.map((action) => {
                const Icon = action.icon;
                return (
                  <Link
                    prefetch={false}
                    key={action.href}
                    href={action.href}
                    className="bg-background/60 hover:bg-accent/50 hover:border-primary/40 focus-visible:ring-ring group flex items-start gap-3.5 rounded-xl border p-4 transition-all hover:shadow-xs focus-visible:ring-2 focus-visible:outline-none"
                  >
                    <div className="bg-primary/10 text-primary ring-primary/15 group-hover:bg-primary/15 flex size-10 shrink-0 items-center justify-center rounded-lg ring-1 transition-colors">
                      <Icon className="size-4.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-semibold tracking-tight">
                          {action.title}
                        </span>
                        <UnreadBadge count={action.badge} />
                      </div>
                      <p className="text-muted-foreground mt-1 line-clamp-2 text-xs leading-relaxed">
                        {action.description}
                      </p>
                    </div>
                    <ArrowRight className="text-muted-foreground/50 group-hover:text-primary mt-1 size-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                );
              })}
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card className="py-0">
          <EmptyState
            title={t.home.dashboardSubtitle}
            icon={<LayoutDashboard className="size-5" />}
          />
        </Card>
      )}
    </div>
  );
}
