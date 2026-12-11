'use client';

import {
  Bell,
  User,
  Monitor,
  KeyRound,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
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
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState } from '@/components/ui/state-display';
import { listNotifications } from '@/services/notifications';
import { useChatUnreadStore } from '@/stores/chat-unread/chat-unread-provider';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';
import { Card, CardTitle, CardHeader, CardContent, CardDescription } from '@/components/ui/card';

export default function HomePage() {
  const { t, locale } = useI18n();

  const currentUser = useCurrentUserStore((state) => state.currentUser);

  const notificationUnreadCount = useChatUnreadStore((state) => state.notificationUnreadCount);
  const unreadConversationCount = useChatUnreadStore((state) => state.unreadConversationCount);

  const sessionsSummaryQuery = useQuery({
    staleTime: 60_000,
    queryKey: ['sessions', 'summary'],
    queryFn: () => getSessions({ page: 1, limit: 5 }),
  });

  const permissions = currentUser?.permissions ?? [];
  const canReadChat = hasPermission(permissions, 'chat', 'read');
  const canReadRoles = hasPermission(permissions, 'roles', 'read');
  const canReadNotifications = hasPermission(permissions, 'notifications', 'read');

  const recentNotificationsQuery = useQuery({
    staleTime: 30_000,
    enabled: canReadNotifications,
    queryKey: ['notifications', 'recent'],
    queryFn: () => listNotifications({ page: 1, limit: 5 }),
  });

  const displayName =
    currentUser?.fullName || currentUser?.username || currentUser?.email || 'User';
  const profileIdentifier = currentUser?.username || currentUser?.id;
  const profileHref = profileIdentifier ? `/${profileIdentifier}` : '/home';

  const roleLabel = hasPermission(permissions, '*', '*')
    ? t.profile.systemAdmin
    : (currentUser?.roles ?? [])
        .map(({ name }: { name: string }) => name.charAt(0).toUpperCase() + name.slice(1))
        .join(', ') || t.profile.notSet;

  const activeSessionTotal = sessionsSummaryQuery.data?.meta.total;
  const currentSession = sessionsSummaryQuery.data?.items.find((s) => s.isCurrent);
  const recentNotifications = recentNotificationsQuery.data?.items ?? [];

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
      title: t.shell.activeSessions,
      description: t.shell.activeSessionsDesc,
    },
  ];

  const signInMethods =
    [currentUser?.hasPassword && t.profile.password, currentUser?.hasGoogleAuth && 'Google']
      .filter(Boolean)
      .join(', ') || t.profile.notSet;

  return (
    <div className="@container/main flex min-w-0 flex-col gap-6">
      <PageHeader
        description={t.home.dashboardSubtitle}
        title={`${t.home.welcomeBack}, ${displayName}`}
        actions={
          <Button asChild size="sm" variant="outline">
            <Link prefetch={false} href={profileHref}>
              <User className="size-3.5" />
              {t.home.profile}
            </Link>
          </Button>
        }
      />

      {/* KPI Overview Grid */}
      <section
        aria-label={t.home.accountStatus}
        className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
      >
        {canReadChat && (
          <Link href="/messages" prefetch={false} className="group block">
            <Card className="hover:border-primary/40 h-full gap-3 py-4 transition-colors">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 px-4 pb-0">
                <CardDescription className="text-xs font-medium">
                  {t.shell.unreadMessages}
                </CardDescription>
                <div className="bg-primary/10 text-primary flex size-8 items-center justify-center rounded-lg">
                  <MessageCircle className="size-4" />
                </div>
              </CardHeader>
              <CardContent className="px-4">
                <div className="text-2xl font-semibold tracking-tight tabular-nums">
                  {unreadConversationCount > 99 ? '99+' : unreadConversationCount}
                </div>
                <p className="text-muted-foreground group-hover:text-primary mt-1 inline-flex items-center gap-1 text-xs transition-colors">
                  {t.shell.viewAll}
                  <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" />
                </p>
              </CardContent>
            </Card>
          </Link>
        )}

        {canReadNotifications && (
          <Link prefetch={false} href="/notifications" className="group block">
            <Card className="hover:border-primary/40 h-full gap-3 py-4 transition-colors">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 px-4 pb-0">
                <CardDescription className="text-xs font-medium">
                  {t.shell.unreadNotifications}
                </CardDescription>
                <div className="bg-info/12 text-info flex size-8 items-center justify-center rounded-lg">
                  <Bell className="size-4" />
                </div>
              </CardHeader>
              <CardContent className="px-4">
                <div className="text-2xl font-semibold tracking-tight tabular-nums">
                  {notificationUnreadCount > 99 ? '99+' : notificationUnreadCount}
                </div>
                <p className="text-muted-foreground group-hover:text-primary mt-1 inline-flex items-center gap-1 text-xs transition-colors">
                  {t.shell.viewAll}
                  <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" />
                </p>
              </CardContent>
            </Card>
          </Link>
        )}

        <Link href="/sessions" prefetch={false} className="group block">
          <Card className="hover:border-primary/40 h-full gap-3 py-4 transition-colors">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 px-4 pb-0">
              <CardDescription className="text-xs font-medium">
                {t.shell.activeSessions}
              </CardDescription>
              <div className="bg-muted text-foreground flex size-8 items-center justify-center rounded-lg">
                <Monitor className="size-4" />
              </div>
            </CardHeader>
            <CardContent className="px-4">
              {sessionsSummaryQuery.isLoading ? (
                <Skeleton className="h-8 w-14" />
              ) : (
                <div className="text-2xl font-semibold tracking-tight tabular-nums">
                  {activeSessionTotal ?? '—'}
                </div>
              )}
              <p className="text-muted-foreground group-hover:text-primary mt-1 inline-flex items-center gap-1 text-xs transition-colors">
                {t.shell.viewAll}
                <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" />
              </p>
            </CardContent>
          </Card>
        </Link>

        <Link prefetch={false} href={profileHref} className="group block">
          <Card className="hover:border-primary/40 h-full gap-3 py-4 transition-colors">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 px-4 pb-0">
              <CardDescription className="text-xs font-medium">
                {t.shell.securityStatus}
              </CardDescription>
              <div
                className={
                  currentUser?.isEmailVerified
                    ? 'bg-success/12 text-success flex size-8 items-center justify-center rounded-lg'
                    : 'bg-warning/15 text-warning-foreground dark:text-warning flex size-8 items-center justify-center rounded-lg'
                }
              >
                {currentUser?.isEmailVerified ? (
                  <CheckCircle2 className="size-4" />
                ) : (
                  <AlertTriangle className="size-4" />
                )}
              </div>
            </CardHeader>
            <CardContent className="px-4">
              <div className="flex items-center gap-2">
                <Badge variant={currentUser?.isEmailVerified ? 'success' : 'warning'}>
                  {currentUser?.isEmailVerified
                    ? t.shell.verifiedAccount
                    : t.shell.unverifiedAccount}
                </Badge>
              </div>
              <p className="text-muted-foreground mt-2 truncate text-xs">{roleLabel}</p>
            </CardContent>
          </Card>
        </Link>
      </section>

      {/* Main Content Split: Live Activity + Account/Session Context */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-2">
          {/* Quick Actions */}
          <Card className="gap-4 py-5">
            <CardHeader className="px-5">
              <CardTitle className="text-base">{t.home.quickActions}</CardTitle>
              <CardDescription>{t.home.quickActionsDescription}</CardDescription>
            </CardHeader>
            <CardContent className="px-5">
              <div className="grid gap-3 sm:grid-cols-2">
                {quickActions.map((action) => {
                  const Icon = action.icon;
                  return (
                    <Link
                      prefetch={false}
                      key={action.href}
                      href={action.href}
                      className="hover:bg-accent/50 hover:border-primary/35 group flex items-start gap-3 rounded-lg border p-3.5 transition-colors"
                    >
                      <div className="bg-primary/10 text-primary flex size-9 shrink-0 items-center justify-center rounded-lg">
                        <Icon className="size-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-medium">{action.title}</span>
                          {action.badge !== undefined && (
                            <Badge
                              variant="destructive"
                              className="h-5 min-w-5 shrink-0 px-1.5 text-[11px] tabular-nums"
                            >
                              {action.badge > 99 ? '99+' : action.badge}
                            </Badge>
                          )}
                        </div>
                        <p className="text-muted-foreground mt-0.5 line-clamp-2 text-xs leading-relaxed">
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

          {/* Live Recent Notifications */}
          {canReadNotifications && (
            <Card className="gap-0 overflow-hidden py-0">
              <CardHeader className="flex flex-row items-center justify-between gap-2 border-b px-5 py-4">
                <div className="min-w-0">
                  <CardTitle className="text-base">{t.shell.recentNotifications}</CardTitle>
                  <CardDescription className="mt-0.5 text-xs">
                    {t.shell.recentNotificationsDesc}
                  </CardDescription>
                </div>
                <Button asChild size="sm" variant="ghost" className="shrink-0 text-xs">
                  <Link prefetch={false} href="/notifications">
                    {t.shell.viewAll}
                    <ArrowRight className="size-3.5" />
                  </Link>
                </Button>
              </CardHeader>
              <CardContent className="p-0">
                {recentNotificationsQuery.isLoading ? (
                  <div className="divide-y">
                    {Array.from({ length: 3 }).map((_, i) => (
                      <div key={i} className="space-y-1.5 px-5 py-3.5">
                        <Skeleton className="h-4 w-44" />
                        <Skeleton className="h-3 w-72 max-w-full" />
                      </div>
                    ))}
                  </div>
                ) : recentNotifications.length === 0 ? (
                  <EmptyState
                    className="py-8"
                    icon={<Bell className="size-5" />}
                    title={t.notifications.emptyInbox}
                  />
                ) : (
                  <div className="divide-y">
                    {recentNotifications.map((item) => {
                      const isUnread = !item.readAt;
                      return (
                        <Link
                          key={item.id}
                          prefetch={false}
                          href="/notifications"
                          className={`hover:bg-muted/50 flex items-start gap-3 px-5 py-3 transition-colors ${
                            isUnread ? 'bg-primary/[0.025]' : ''
                          }`}
                        >
                          <span className="mt-1.5 flex size-2 shrink-0 items-center justify-center">
                            {isUnread && <span className="bg-primary size-2 rounded-full" />}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-baseline justify-between gap-2">
                              <p
                                className={`truncate text-sm ${
                                  isUnread ? 'font-semibold' : 'font-medium'
                                }`}
                              >
                                {item.title}
                              </p>
                              <time className="text-muted-foreground shrink-0 text-[11px] tabular-nums">
                                {new Date(item.createdAt).toLocaleDateString(locale)}
                              </time>
                            </div>
                            {item.body && (
                              <p className="text-muted-foreground mt-0.5 line-clamp-1 text-xs">
                                {item.body}
                              </p>
                            )}
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right Column: Account & Current Session Context */}
        <Card className="h-fit gap-0 overflow-hidden py-0">
          <CardHeader className="border-b px-5 py-4">
            <CardTitle className="text-base">{t.shell.accountOverview}</CardTitle>
            <CardDescription className="text-xs">{t.shell.accountOverviewDesc}</CardDescription>
          </CardHeader>
          <CardContent className="divide-y p-0 text-sm">
            <div className="flex items-center justify-between gap-3 px-5 py-3">
              <span className="text-muted-foreground text-xs">{t.profile.role}</span>
              <span className="truncate text-right text-xs font-medium">{roleLabel}</span>
            </div>
            <div className="flex items-center justify-between gap-3 px-5 py-3">
              <span className="text-muted-foreground text-xs">{t.profile.signInMethod}</span>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                <KeyRound className="text-muted-foreground size-3.5" />
                {signInMethods}
              </span>
            </div>
            <div className="space-y-1.5 px-5 py-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground text-xs">{t.shell.currentDevice}</span>
                <Badge variant="success" className="h-5 px-1.5 text-[10px]">
                  {t.sessions.current}
                </Badge>
              </div>
              {sessionsSummaryQuery.isLoading ? (
                <Skeleton className="h-4 w-36" />
              ) : currentSession ? (
                <div className="space-y-0.5">
                  <p className="truncate text-xs font-medium">{currentSession.deviceName}</p>
                  <p className="text-muted-foreground font-mono text-[11px]">
                    {currentSession.ipAddress}
                  </p>
                </div>
              ) : (
                <p className="text-muted-foreground text-xs">—</p>
              )}
            </div>
            <div className="flex flex-col gap-2 p-4">
              <Button asChild size="sm" variant="outline" className="w-full justify-between">
                <Link href="/sessions" prefetch={false}>
                  <span>{t.shell.manageSessions}</span>
                  <ArrowRight className="size-3.5" />
                </Link>
              </Button>
              <Button asChild size="sm" variant="ghost" className="w-full justify-between">
                <Link prefetch={false} href={profileHref}>
                  <span>{t.home.profile}</span>
                  <ArrowRight className="size-3.5" />
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
