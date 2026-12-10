'use client';

import {
  Bell,
  User,
  Monitor,
  ArrowRight,
  AlertCircle,
  ShieldCheck,
  CheckCircle2,
  MessageCircle,
} from 'lucide-react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { getSessions } from '@/services/sessions';
import { Skeleton } from '@/components/ui/skeleton';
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

  const { data: sessionsData, isLoading: loadingSessions } = useQuery({
    staleTime: 60_000,
    queryKey: ['home', 'sessions-summary'],
    queryFn: () => getSessions({ page: 1, limit: 1 }),
  });

  const permissions = currentUser?.permissions ?? [];
  const canReadChat = hasPermission(permissions, 'chat', 'read');
  const canReadRoles = hasPermission(permissions, 'roles', 'read');
  const canReadNotifications = hasPermission(permissions, 'notifications', 'read');

  const displayName =
    currentUser?.fullName || currentUser?.username || currentUser?.email || 'User';
  const profileIdentifier = currentUser?.username || currentUser?.id;
  const profileHref = profileIdentifier ? `/${profileIdentifier}` : '/home';
  const activeSessionCount = sessionsData?.meta.total ?? 0;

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
    {
      icon: Monitor,
      href: '/sessions',
      title: t.home.sessions,
      description: t.home.sessionsDesc,
    },
    {
      icon: User,
      href: profileHref,
      title: t.home.profile,
      description: t.home.profileDesc,
    },
  ];

  return (
    <div className="@container/main flex flex-col gap-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {t.home.welcomeBack}, {displayName}
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">{t.home.dashboardSubtitle}</p>
        </div>
        <Button asChild size="sm" className="w-fit" variant="outline">
          <Link href={profileHref}>
            <User className="size-4" />
            {t.home.viewProfile}
          </Link>
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {canReadChat && (
          <Link href="/messages" className="group block">
            <Card className="hover:border-primary/40 h-full transition-colors">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-muted-foreground text-sm font-medium">
                  {t.home.unreadMessages}
                </CardTitle>
                <MessageCircle className="text-muted-foreground group-hover:text-primary size-4 transition-colors" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-semibold tabular-nums">{unreadConversationCount}</div>
              </CardContent>
            </Card>
          </Link>
        )}

        {canReadNotifications && (
          <Link href="/notifications" className="group block">
            <Card className="hover:border-primary/40 h-full transition-colors">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-muted-foreground text-sm font-medium">
                  {t.home.unreadNotifications}
                </CardTitle>
                <Bell className="text-muted-foreground group-hover:text-primary size-4 transition-colors" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-semibold tabular-nums">{notificationUnreadCount}</div>
              </CardContent>
            </Card>
          </Link>
        )}

        <Link href="/sessions" className="group block">
          <Card className="hover:border-primary/40 h-full transition-colors">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-muted-foreground text-sm font-medium">
                {t.home.activeSessions}
              </CardTitle>
              <Monitor className="text-muted-foreground group-hover:text-primary size-4 transition-colors" />
            </CardHeader>
            <CardContent>
              {loadingSessions ? (
                <Skeleton className="h-8 w-12" />
              ) : (
                <div className="text-2xl font-semibold tabular-nums">{activeSessionCount}</div>
              )}
            </CardContent>
          </Card>
        </Link>

        <Link href={profileHref} className="group block">
          <Card className="hover:border-primary/40 h-full transition-colors">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-muted-foreground text-sm font-medium">
                {t.home.accountStatus}
              </CardTitle>
              {currentUser?.isEmailVerified ? (
                <CheckCircle2 className="size-4 text-emerald-500" />
              ) : (
                <AlertCircle className="size-4 text-amber-500" />
              )}
            </CardHeader>
            <CardContent className="flex flex-wrap items-center gap-2">
              <Badge variant={currentUser?.isActive ? 'default' : 'secondary'}>
                {currentUser?.isActive ? t.profile.active : t.profile.inactive}
              </Badge>
              <Badge variant={currentUser?.isEmailVerified ? 'secondary' : 'outline'}>
                {currentUser?.isEmailVerified ? t.profile.verified : t.profile.notVerified}
              </Badge>
            </CardContent>
          </Card>
        </Link>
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
                      {action.badge !== undefined && (
                        <Badge
                          variant="destructive"
                          className="h-5 min-w-5 px-1.5 text-[11px] tabular-nums"
                        >
                          {action.badge > 99 ? '99+' : action.badge}
                        </Badge>
                      )}
                    </div>
                    <p className="text-muted-foreground mt-0.5 line-clamp-2 text-xs">
                      {action.description}
                    </p>
                  </div>
                  <ArrowRight className="text-muted-foreground group-hover:text-foreground mt-0.5 size-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
                </Link>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
