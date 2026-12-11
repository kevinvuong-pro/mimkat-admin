'use client';

import Link from 'next/link';
import { Bell, ShieldCheck, MessageCircle } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { useI18n } from '@/providers/i18n-provider';
import { hasPermission } from '@/lib/auth/permissions';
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
  const canReadRoles = hasPermission(permissions, 'roles', 'read');
  const canReadNotifications = hasPermission(permissions, 'notifications', 'read');

  const displayName =
    currentUser?.fullName || currentUser?.username || currentUser?.email || 'User';

  const quickActions = [
    ...(canReadChat
      ? [
          {
            href: '/messages',
            icon: MessageCircle,
            title: t.sidebar.messages,
            description: t.home.messagesDesc,
            badge: unreadConversationCount > 0 ? unreadConversationCount : undefined,
          },
        ]
      : []),
    ...(canReadNotifications
      ? [
          {
            icon: Bell,
            href: '/notifications',
            title: t.sidebar.notifications,
            description: t.home.notificationsDesc,
            badge: notificationUnreadCount > 0 ? notificationUnreadCount : undefined,
          },
        ]
      : []),
    ...(canReadRoles
      ? [
          {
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
      <div className="flex flex-col">
        <h1 className="text-xl font-semibold tracking-tight break-words sm:text-2xl">
          {t.home.welcomeBack}, {displayName}
        </h1>
        <p className="text-muted-foreground mt-1 text-sm">{t.home.dashboardSubtitle}</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t.home.quickActions}</CardTitle>
          <CardDescription>{t.home.quickActionsDescription}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {quickActions.map((action) => {
              const Icon = action.icon;
              return (
                <Link
                  key={action.href}
                  href={action.href}
                  className="hover:bg-accent/50 hover:border-primary/30 group flex items-start gap-3 rounded-lg border p-3.5 transition-colors"
                >
                  <div className="bg-primary/10 text-primary flex size-9 shrink-0 items-center justify-center rounded-md">
                    <Icon className="size-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium">{action.title}</span>
                    </div>
                    <p className="text-muted-foreground mt-0.5 line-clamp-2 text-xs">
                      {action.description}
                    </p>
                  </div>
                  {action.badge !== undefined && (
                    <Badge
                      variant="destructive"
                      className="h-5 min-w-5 shrink-0 px-1.5 text-[11px] tabular-nums"
                    >
                      {action.badge > 99 ? '99+' : action.badge}
                    </Badge>
                  )}
                </Link>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
