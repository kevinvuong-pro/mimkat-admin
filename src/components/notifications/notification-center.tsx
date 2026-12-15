'use client';

import { toast } from 'sonner';
import { useRouter } from 'next/navigation';
import { useMutation, useQueryClient, useInfiniteQuery } from '@tanstack/react-query';
import { Bell, Send, BellOff, Loader2, ArrowUpRight, CheckCircle2 } from 'lucide-react';
import { useRef, useMemo, useState, useEffect, useCallback, useSyncExternalStore } from 'react';

import {
  revokeFcmToken,
  listNotifications,
  markNotificationRead,
  getUnreadNotificationCount,
} from '@/services/notifications';
import {
  clearSyncedPushToken,
  registerWebPushToken,
  ensurePushTokenSynced,
  setPushDisabledForUser,
} from '@/lib/notifications/push-sync';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  removePushToken,
  isPushConfigured,
  requestPushToken,
  getExistingPushToken,
} from '@/lib/notifications/firebase-messaging';
import { Skeleton } from '@/components/ui/skeleton';
import { useI18n } from '@/providers/i18n-provider';
import { hasPermission } from '@/lib/auth/permissions';
import { PageHeader } from '@/components/ui/page-header';
import { formatDate } from '@/lib/formatting/formatters';
import { getNextPageParam, resolveSameOriginPath } from '@/lib/utils';
import { EmptyState, ErrorState } from '@/components/ui/state-display';
import { useIntersectionObserver } from '@/hooks/use-intersection-observer';
import { useChatUnreadStore } from '@/stores/chat-unread/chat-unread-provider';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';
import { NotificationComposeSheet } from '@/components/notifications/notification-compose-sheet';
import { Card, CardTitle, CardHeader, CardContent, CardDescription } from '@/components/ui/card';

type InboxFilter = 'all' | 'unread';

const permissionListeners = new Set<() => void>();

const notifyPermissionListeners = () => {
  permissionListeners.forEach((listener) => listener());
};

const subscribeNotificationPermission = (listener: () => void) => {
  permissionListeners.add(listener);
  let permissionStatus: null | PermissionStatus = null;
  let active = true;

  if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
    navigator.permissions
      .query({ name: 'notifications' })
      .then((status) => {
        if (!active) return;
        permissionStatus = status;
        status.onchange = notifyPermissionListeners;
      })
      .catch(() => {
        // Ignore Permissions API errors on unsupported browsers
      });
  }

  return () => {
    active = false;
    permissionListeners.delete(listener);
    if (permissionStatus) {
      permissionStatus.onchange = null;
    }
  };
};

const getNotificationPermissionSnapshot = (): NotificationPermission =>
  typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'default';

const getNotificationPermissionServerSnapshot = (): NotificationPermission => 'default';

export function NotificationCenter() {
  const router = useRouter();

  const { t, locale } = useI18n();

  const queryClient = useQueryClient();

  const setNotificationUnreadCount = useChatUnreadStore(
    (state) => state.setNotificationUnreadCount,
  );

  const currentUser = useCurrentUserStore((state) => state.currentUser);

  const [composeOpen, setComposeOpen] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [isPushUpdating, setIsPushUpdating] = useState(false);
  const [inboxFilter, setInboxFilter] = useState<InboxFilter>('all');

  const permission = useSyncExternalStore(
    subscribeNotificationPermission,
    getNotificationPermissionSnapshot,
    getNotificationPermissionServerSnapshot,
  );

  const refreshNotificationUnreadCount = useCallback(async () => {
    try {
      const result = await getUnreadNotificationCount();
      setNotificationUnreadCount(result?.unreadCount ?? 0);
    } catch {
      // swallow network error; badge will re-sync on reconnect
    }
  }, [setNotificationUnreadCount]);

  const markReadMutation = useMutation({
    onError: (error) => toast.error(error.message),
    mutationFn: markNotificationRead,
    onSuccess: async () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      await refreshNotificationUnreadCount();
    },
  });

  const loadMoreRef = useRef<HTMLDivElement>(null);
  const inboxScrollRef = useRef<HTMLDivElement>(null);

  const currentUserId = currentUser?.id;
  const permissions = currentUser?.permissions ?? [];

  const configured = isPushConfigured();
  const canReadUsers = hasPermission(permissions, 'users', 'read');
  const canSend = hasPermission(permissions, 'notifications', 'create');
  const canReadNotifications = hasPermission(permissions, 'notifications', 'read');
  const canManageDevices = hasPermission(permissions, 'notifications', 'manage_devices');

  const notificationsQuery = useInfiniteQuery({
    initialPageParam: 1,
    enabled: canReadNotifications,
    queryKey: ['notifications', inboxFilter],
    queryFn: ({ pageParam }) =>
      listNotifications({
        limit: 20,
        page: pageParam,
        ...(inboxFilter === 'unread' ? { unreadOnly: true } : {}),
      }),
    getNextPageParam,
  });

  const { hasNextPage, fetchNextPage, isFetchingNextPage } = notificationsQuery;
  const loadMoreNotifications = useCallback(() => {
    void fetchNextPage();
  }, [fetchNextPage]);

  useIntersectionObserver(loadMoreRef, {
    rootRef: inboxScrollRef,
    onIntersect: loadMoreNotifications,
    enabled: Boolean(hasNextPage && !isFetchingNextPage),
  });

  useEffect(() => {
    if (!currentUserId || !canManageDevices || !configured) return;

    let active = true;
    ensurePushTokenSynced(currentUserId)
      .then((synced) => {
        if (!active || !synced) return;
        setPushEnabled(true);
      })
      .catch((error: Error) => {
        if (active) toast.error(error.message);
      });

    return () => {
      active = false;
    };
  }, [currentUserId, canManageDevices, configured]);

  const enablePush = async () => {
    if (!currentUserId || !canManageDevices) return;
    setIsPushUpdating(true);
    try {
      const token = await requestPushToken();
      await registerWebPushToken(currentUserId, token);
      setPushDisabledForUser(currentUserId, false);
      notifyPermissionListeners();
      setPushEnabled(true);
      toast.success(t.notifications.pushEnabled);
    } catch (error) {
      notifyPermissionListeners();
      toast.error(error instanceof Error ? error.message : t.notifications.pushEnableError);
    } finally {
      setIsPushUpdating(false);
    }
  };

  const disablePush = async () => {
    if (!currentUserId || !canManageDevices) return;
    setIsPushUpdating(true);
    try {
      const token = await getExistingPushToken();
      if (token) await revokeFcmToken({ token });
      clearSyncedPushToken();
      setPushDisabledForUser(currentUserId, true);
      setPushEnabled(false);
      if (token) await removePushToken();
      toast.success(t.notifications.pushDisabled);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t.notifications.pushDisableError);
    } finally {
      setIsPushUpdating(false);
    }
  };

  const notifications = useMemo(
    () =>
      Array.from(
        new Map(
          (notificationsQuery.data?.pages.flatMap(({ items }) => items) ?? []).map((item) => [
            item.id,
            item,
          ]),
        ).values(),
      ),
    [notificationsQuery.data],
  );

  const handleInboxFilterChange = (nextFilter: InboxFilter) => {
    setInboxFilter(nextFilter);
    inboxScrollRef.current?.scrollTo({ top: 0 });
  };

  if (!canReadNotifications && !canSend && !canManageDevices) {
    return <EmptyState icon={<Bell className="size-5" />} title={t.accessControl.noPermission} />;
  }

  return (
    <div
      data-viewport-fit="true"
      className="@container/main flex min-h-0 w-full min-w-0 flex-1 flex-col gap-6"
    >
      <PageHeader
        className="shrink-0"
        title={t.notifications.title}
        icon={<Bell className="size-5" />}
        description={t.notifications.description}
        actions={
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            {canManageDevices && (
              <Button
                size="sm"
                type="button"
                className="flex-1 sm:flex-initial"
                variant={pushEnabled ? 'outline' : 'secondary'}
                onClick={() => void (pushEnabled ? disablePush() : enablePush())}
                disabled={isPushUpdating || !configured || permission === 'denied'}
                title={
                  !configured
                    ? t.notifications.notConfigured
                    : permission === 'denied'
                      ? t.notifications.blocked
                      : undefined
                }
              >
                {isPushUpdating ? (
                  <Loader2 className="animate-spin" />
                ) : pushEnabled ? (
                  <BellOff />
                ) : (
                  <Bell />
                )}
                {isPushUpdating
                  ? pushEnabled
                    ? t.notifications.disablingPush
                    : t.notifications.enablingPush
                  : pushEnabled
                    ? t.notifications.disablePush
                    : t.notifications.enablePush}
              </Button>
            )}
            {canSend && (
              <Button
                size="sm"
                type="button"
                className="flex-1 sm:flex-initial"
                onClick={() => setComposeOpen(true)}
              >
                <Send className="size-3.5" />
                {t.shell.composeNotification}
              </Button>
            )}
          </div>
        }
      />

      {canReadNotifications && (
        <Card className="flex min-h-0 flex-1 flex-col gap-0 overflow-hidden py-0">
          <CardHeader className="flex shrink-0 flex-row flex-wrap items-center justify-between gap-3 border-b px-4 py-4 sm:px-5">
            <div className="min-w-0 flex-1">
              <CardTitle className="text-base">{t.notifications.inboxTitle}</CardTitle>
              <CardDescription className="mt-0.5 text-xs sm:text-sm">
                {t.notifications.inboxDescription}
              </CardDescription>
            </div>

            <div className="bg-muted ml-auto inline-flex w-fit shrink-0 rounded-lg p-0.5">
              <button
                type="button"
                aria-pressed={inboxFilter === 'all'}
                onClick={() => handleInboxFilterChange('all')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  inboxFilter === 'all'
                    ? 'bg-background text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {t.shell.allNotifications}
              </button>
              <button
                type="button"
                aria-pressed={inboxFilter === 'unread'}
                onClick={() => handleInboxFilterChange('unread')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  inboxFilter === 'unread'
                    ? 'bg-background text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {t.shell.unreadOnly}
              </button>
            </div>
          </CardHeader>

          <CardContent ref={inboxScrollRef} className="min-h-0 flex-1 overflow-y-auto p-0">
            {notificationsQuery.isPending && (
              <div className="divide-y">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="space-y-2 px-4 py-4 sm:px-5">
                    <div className="flex items-center justify-between gap-4">
                      <Skeleton className="h-4 w-48" />
                      <Skeleton className="h-3 w-20" />
                    </div>
                    <Skeleton className="h-3.5 w-full max-w-xl" />
                  </div>
                ))}
              </div>
            )}

            {notificationsQuery.isError && (
              <div className="p-4">
                <ErrorState
                  retryLabel={t.home.retry}
                  title={notificationsQuery.error.message}
                  onRetry={() => void notificationsQuery.refetch()}
                />
              </div>
            )}

            {!notificationsQuery.isPending &&
              !notificationsQuery.isError &&
              notifications.length === 0 && (
                <EmptyState
                  title={
                    inboxFilter === 'unread'
                      ? t.shell.noUnreadNotifications
                      : t.notifications.emptyInbox
                  }
                  icon={
                    inboxFilter === 'unread' ? (
                      <CheckCircle2 className="text-success size-5" />
                    ) : (
                      <Bell className="size-5" />
                    )
                  }
                  action={
                    inboxFilter === 'unread' ? (
                      <Button
                        size="sm"
                        type="button"
                        variant="outline"
                        onClick={() => handleInboxFilterChange('all')}
                      >
                        {t.shell.allNotifications}
                      </Button>
                    ) : undefined
                  }
                />
              )}

            {notifications.length > 0 && (
              <div className="divide-y">
                {notifications.map((notification) => {
                  const isUnread = !notification.readAt;
                  return (
                    <button
                      type="button"
                      key={notification.id}
                      className={`hover:bg-muted/50 focus-visible:ring-ring group flex w-full cursor-pointer items-start gap-3 px-4 py-3.5 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset sm:px-5 ${
                        isUnread ? 'bg-primary/[0.04] dark:bg-primary/[0.09]' : ''
                      }`}
                      onClick={() => {
                        if (isUnread) markReadMutation.mutate({ notificationId: notification.id });
                        if (notification.url) {
                          const targetPath = resolveSameOriginPath(notification.url);
                          if (targetPath) router.push(targetPath);
                        }
                      }}
                    >
                      <div className="mt-1.5 flex size-2 shrink-0 items-center justify-center">
                        {isUnread && (
                          <span
                            aria-label={t.notifications.unread}
                            className="bg-primary size-2 rounded-full"
                          />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <span
                            className={`min-w-0 text-sm break-words ${
                              isUnread
                                ? 'text-foreground font-semibold'
                                : 'text-foreground/90 font-medium'
                            }`}
                          >
                            {notification.title}
                          </span>
                          <time className="text-muted-foreground shrink-0 text-xs tabular-nums">
                            {formatDate(notification.createdAt, locale)}
                          </time>
                        </div>
                        {notification.body && (
                          <p className="text-muted-foreground mt-1 text-sm leading-relaxed break-words">
                            {notification.body}
                          </p>
                        )}
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          {notification.type && (
                            <Badge
                              variant="secondary"
                              className="h-5 px-1.5 font-mono text-[10px] font-normal"
                            >
                              {notification.type}
                            </Badge>
                          )}
                          {notification.url && (
                            <span className="text-primary inline-flex max-w-xs items-center gap-0.5 text-xs font-medium opacity-85 group-hover:opacity-100">
                              <span className="truncate">{notification.url}</span>
                              <ArrowUpRight className="size-3 shrink-0" />
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {(hasNextPage || isFetchingNextPage) && (
              <div
                ref={loadMoreRef}
                aria-live="polite"
                className="text-muted-foreground flex items-center justify-center gap-2 border-t py-3 text-sm"
              >
                {isFetchingNextPage && (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    {t.notifications.loadingInbox}
                  </>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {canSend && (
        <NotificationComposeSheet
          open={composeOpen}
          canReadUsers={canReadUsers}
          currentUserId={currentUserId}
          onOpenChange={setComposeOpen}
        />
      )}
    </div>
  );
}
