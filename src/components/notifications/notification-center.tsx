'use client';

import { toast } from 'sonner';
import { useRouter } from 'next/navigation';
import { Bell, BellOff, Loader2 } from 'lucide-react';
import { useRef, useState, useEffect, useCallback } from 'react';
import { useMutation, useQueryClient, useInfiniteQuery } from '@tanstack/react-query';

import {
  revokeFcmToken,
  listNotifications,
  createNotification,
  markNotificationRead,
  getUnreadNotificationCount,
} from '@/services/notifications';
import {
  clearSyncedPushToken,
  registerWebPushToken,
  syncPushTokenForUser,
  isPushDisabledForUser,
  setPushDisabledForUser,
} from '@/lib/notifications/push-sync';
import { listUsers } from '@/services/rbac';
import { toggleListItem } from '@/lib/utils';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  removePushToken,
  isPushConfigured,
  requestPushToken,
  getExistingPushToken,
} from '@/lib/notifications/firebase-messaging';
import { useI18n } from '@/providers/i18n-provider';
import { hasPermission } from '@/lib/auth/permissions';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { useChatUnreadStore } from '@/stores/chat-unread/chat-unread-provider';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';
import { Card, CardTitle, CardHeader, CardContent, CardDescription } from '@/components/ui/card';

export function NotificationCenter() {
  const router = useRouter();

  const { t, locale } = useI18n();

  const queryClient = useQueryClient();

  const setNotificationUnreadCount = useChatUnreadStore(
    (state) => state.setNotificationUnreadCount,
  );

  const currentUser = useCurrentUserStore((state) => state.currentUser);

  const [url, setUrl] = useState('');
  const [body, setBody] = useState('');
  const [title, setTitle] = useState('');
  const [search, setSearch] = useState('');
  const [sendToAll, setSendToAll] = useState(true);
  const [type, setType] = useState('announcement');
  const [pushEnabled, setPushEnabled] = useState(false);
  const [isPushUpdating, setIsPushUpdating] = useState(false);
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [permission, setPermission] = useState<NotificationPermission>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'default',
  );

  const markReadMutation = useMutation({
    onError: (error) => toast.error(error.message),
    mutationFn: markNotificationRead,
    onSuccess: async () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      await refreshNotificationUnreadCount();
    },
  });
  const recipientsSearchMutation = useMutation({
    mutationFn: (searchTerm: string) =>
      listUsers({ page: 1, limit: 100, isActive: true, search: searchTerm }),
  });
  const sendMutation = useMutation({
    onError: (error) => toast.error(error.message),
    mutationFn: createNotification,
    onSuccess: async (result) => {
      toast.success(t.notifications.savedForUsers.replace('{count}', String(result.created)));
      setSendToAll(false);
      setSelectedUserIds([]);
      setTitle('');
      setBody('');
      setUrl('');

      await queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const refreshNotificationUnreadCount = useCallback(async () => {
    try {
      const result = await getUnreadNotificationCount();
      setNotificationUnreadCount(result?.unreadCount ?? 0);
    } catch {
      // swallow lỗi mạng, badge sẽ được khôi phục sau lần kết nối lại
    }
  }, [setNotificationUnreadCount]);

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
    queryKey: ['notifications'],
    enabled: canReadNotifications,
    queryFn: ({ pageParam }) => listNotifications({ limit: 10, page: pageParam }),
    getNextPageParam: (lastPage) =>
      lastPage.meta.hasNextPage ? lastPage.meta.page + 1 : undefined,
  });

  const { hasNextPage, fetchNextPage, isFetchingNextPage } = notificationsQuery;

  useEffect(() => {
    const trigger = loadMoreRef.current;
    if (!trigger || !hasNextPage || isFetchingNextPage) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) void fetchNextPage();
      },
      { rootMargin: '120px', root: inboxScrollRef.current },
    );
    observer.observe(trigger);

    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const searchRecipients = recipientsSearchMutation.mutate;

  useEffect(() => {
    if (!currentUserId || !canManageDevices) return;
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (!configured || Notification.permission !== 'granted') return;
    try {
      if (isPushDisabledForUser(currentUserId)) return;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t.notifications.pushPreferenceError);
      return;
    }

    let active = true;
    getExistingPushToken()
      .then(async (token) => {
        if (!token) return;
        await syncPushTokenForUser(currentUserId, token);
        setPushDisabledForUser(currentUserId, false);
        if (active) setPushEnabled(true);
      })
      .catch((error: Error) => {
        if (active) toast.error(error.message);
      });

    return () => {
      active = false;
    };
  }, [currentUserId, canManageDevices, configured, t.notifications.pushPreferenceError]);

  useEffect(() => {
    if (canSend && canReadUsers) searchRecipients('');
  }, [canReadUsers, canSend, searchRecipients]);

  const enablePush = async () => {
    if (!currentUserId || !canManageDevices) return;
    setIsPushUpdating(true);
    try {
      const token = await requestPushToken();
      await registerWebPushToken(currentUserId, token);
      setPushDisabledForUser(currentUserId, false);
      setPermission(Notification.permission);
      setPushEnabled(true);
      toast.success(t.notifications.pushEnabled);
    } catch (error) {
      if ('Notification' in window) setPermission(Notification.permission);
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

  const toggleRecipient = (userId: string) => {
    if (!selectedUserIds.includes(userId) && selectedUserIds.length >= 500) {
      toast.error(t.notifications.maxRecipientsError);
      return;
    }

    setSelectedUserIds((selected) => toggleListItem(selected, userId));
  };

  const submitNotification = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!sendToAll && selectedUserIds.length === 0) return;
    sendMutation.mutate({
      sendToAll,
      body: body.trim(),
      type: type.trim(),
      title: title.trim(),
      userIds: sendToAll ? [] : selectedUserIds,
      ...(url.trim() && { url: url.trim() }),
    });
  };

  const notifications = Array.from(
    new Map(
      (notificationsQuery.data?.pages.flatMap(({ items }) => items) ?? []).map((item) => [
        item.id,
        item,
      ]),
    ).values(),
  );
  const recipientItems = recipientsSearchMutation.data?.items.filter(
    (user) => user.id !== currentUserId,
  );

  return (
    <div className="@container/main flex w-full min-w-0 flex-col gap-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
            {t.notifications.title}
          </h1>
          <p className="text-muted-foreground text-sm">{t.notifications.description}</p>
        </div>

        {canManageDevices && (
          <Button
            type="button"
            className="w-full shrink-0 sm:ml-auto sm:w-auto"
            variant={pushEnabled ? 'outline' : 'default'}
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
      </header>

      {canSend && (
        <Card>
          <CardHeader>
            <CardTitle>{t.notifications.sendTitle}</CardTitle>
            <CardDescription>{t.notifications.sendDescription}</CardDescription>
          </CardHeader>
          <CardContent>
            {!canReadUsers ? (
              <p role="alert" className="text-destructive text-sm">
                {t.notifications.readUsersRequired}
              </p>
            ) : (
              <form className="space-y-4" onSubmit={submitNotification}>
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-sm font-medium" htmlFor="notification-recipient-search">
                      {t.notifications.recipients}
                    </label>
                    <label className="flex cursor-pointer items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={sendToAll}
                        onChange={(event) => setSendToAll(event.target.checked)}
                      />
                      <span>{t.notifications.sendToAllLabel}</span>
                    </label>
                  </div>
                  {!sendToAll && (
                    <>
                      <Input
                        value={search}
                        id="notification-recipient-search"
                        placeholder={t.notifications.searchPlaceholder}
                        onChange={(event) => setSearch(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key !== 'Enter') return;
                          event.preventDefault();
                          searchRecipients(search.trim());
                        }}
                      />
                      {recipientsSearchMutation.isPending && (
                        <div className="max-h-48 space-y-1 overflow-y-auto rounded-md border p-2">
                          <p className="text-muted-foreground p-2 text-sm">
                            {t.notifications.loadingUsers}
                          </p>
                        </div>
                      )}
                      {recipientsSearchMutation.isError && (
                        <div className="max-h-48 space-y-1 overflow-y-auto rounded-md border p-2">
                          <p role="alert" className="text-destructive p-2 text-sm">
                            {recipientsSearchMutation.error.message}
                          </p>
                        </div>
                      )}
                      {recipientItems &&
                        (recipientItems.length === 0 ? (
                          <div className="max-h-48 space-y-1 overflow-y-auto rounded-md border p-2">
                            <p className="text-muted-foreground p-2 text-sm">
                              {t.notifications.noMatchingUsers}
                            </p>
                          </div>
                        ) : (
                          <>
                            <div className="max-h-60 space-y-1 overflow-y-auto rounded-md border p-2">
                              {recipientItems.map((user) => (
                                <label
                                  key={user.id}
                                  className="hover:bg-muted flex cursor-pointer items-center gap-2.5 rounded p-2 text-sm"
                                >
                                  <input
                                    type="checkbox"
                                    className="accent-primary shrink-0"
                                    onChange={() => toggleRecipient(user.id)}
                                    checked={selectedUserIds.includes(user.id)}
                                  />
                                  <Avatar className="size-6 shrink-0">
                                    <AvatarImage
                                      src={user.avatar || '/images/default-avatar.png'}
                                      alt={user.fullName || user.username || user.email}
                                    />
                                    <AvatarFallback>
                                      {(user.fullName ||
                                        user.username ||
                                        user.email)[0]?.toUpperCase() || '?'}
                                    </AvatarFallback>
                                  </Avatar>
                                  <div className="flex min-w-0 flex-1 flex-col sm:flex-row sm:items-center sm:justify-between sm:gap-2">
                                    <span className="truncate font-medium">
                                      {user.fullName || user.username || user.email}
                                    </span>
                                    <span className="text-muted-foreground truncate text-xs sm:text-sm">
                                      {user.email}
                                    </span>
                                  </div>
                                </label>
                              ))}
                            </div>
                            <p className="text-muted-foreground text-xs">
                              {selectedUserIds.length
                                ? t.notifications.selectedSummary.replace(
                                    '{count}',
                                    String(selectedUserIds.length),
                                  )
                                : null}
                            </p>
                          </>
                        ))}
                    </>
                  )}
                </div>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <label className="flex flex-col gap-1.5 text-sm font-medium">
                    {t.notifications.fieldTitle}
                    <Input
                      required
                      value={title}
                      maxLength={120}
                      onChange={(event) => setTitle(event.target.value)}
                    />
                  </label>
                  <label className="flex flex-col gap-1.5 text-sm font-medium">
                    {t.notifications.fieldType}
                    <Input
                      required
                      value={type}
                      maxLength={60}
                      pattern="[a-z0-9._\-]{1,60}"
                      onChange={(event) => setType(event.target.value)}
                    />
                  </label>
                  <label className="flex flex-col gap-1.5 text-sm font-medium sm:col-span-2 lg:col-span-1">
                    {t.notifications.fieldUrl}
                    <Input
                      value={url}
                      maxLength={256}
                      placeholder="/home"
                      pattern="/(?![\\/]).*"
                      onChange={(event) => setUrl(event.target.value)}
                    />
                  </label>
                </div>
                <label className="flex flex-col gap-1.5 text-sm font-medium">
                  {t.notifications.fieldMessage}
                  <textarea
                    required
                    value={body}
                    maxLength={4000}
                    onChange={(event) => setBody(event.target.value)}
                    className="border-input bg-background focus-visible:border-ring focus-visible:ring-ring/50 min-h-24 w-full rounded-md border px-3 py-2 text-sm outline-none focus-visible:ring-[3px]"
                  />
                </label>
                <Button
                  type="submit"
                  disabled={
                    sendMutation.isPending ||
                    !title.trim() ||
                    !type.trim() ||
                    !body.trim() ||
                    (!sendToAll && selectedUserIds.length === 0)
                  }
                >
                  {sendMutation.isPending && <Loader2 className="animate-spin" />}
                  {sendToAll
                    ? t.notifications.sendToAll
                    : selectedUserIds.length
                      ? t.notifications.sendToSelected.replace(
                          '{count}',
                          String(selectedUserIds.length),
                        )
                      : t.notifications.sendNotification}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      )}

      {canReadNotifications && (
        <Card className="max-h-[min(720px,calc(100dvh-14rem))]">
          <CardHeader>
            <CardTitle>{t.notifications.inboxTitle}</CardTitle>
            <CardDescription>{t.notifications.inboxDescription}</CardDescription>
          </CardHeader>
          <CardContent ref={inboxScrollRef} className="min-h-0 flex-1 space-y-4 overflow-y-auto">
            {notificationsQuery.isPending && (
              <div className="text-muted-foreground flex items-center gap-2 text-sm">
                <Loader2 className="size-4 animate-spin" /> {t.notifications.loadingInbox}
              </div>
            )}
            {notificationsQuery.isError && (
              <p role="alert" className="text-destructive text-sm">
                {notificationsQuery.error.message}
              </p>
            )}
            {!notificationsQuery.isPending &&
              !notificationsQuery.isError &&
              notifications.length === 0 && (
                <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
                  <Bell className="text-muted-foreground/50 size-8" />
                  <p className="text-muted-foreground text-sm">{t.notifications.emptyInbox}</p>
                </div>
              )}
            {notifications.map((notification) => (
              <button
                type="button"
                key={notification.id}
                className={`hover:bg-muted/50 w-full rounded-lg border p-4 text-left transition-colors ${
                  !notification.readAt ? 'border-primary/25 bg-primary/[0.03]' : ''
                }`}
                onClick={() => {
                  if (!notification.readAt)
                    markReadMutation.mutate({ notificationId: notification.id });
                  if (notification.url) {
                    try {
                      const target = new URL(notification.url, window.location.origin);
                      if (target.origin === window.location.origin) {
                        router.push(`${target.pathname}${target.search}${target.hash}`);
                      }
                    } catch {
                      // ignore malformed URL
                    }
                  }
                }}
              >
                <div className="flex items-start justify-between gap-4">
                  <span className="min-w-0 font-medium break-words">{notification.title}</span>
                  {!notification.readAt && (
                    <span
                      aria-label={t.notifications.unread}
                      className="bg-primary mt-1 size-2 shrink-0 rounded-full"
                    />
                  )}
                </div>
                {notification.body && (
                  <p className="text-muted-foreground mt-1 text-sm break-words">
                    {notification.body}
                  </p>
                )}
                <time className="text-muted-foreground mt-2 block text-xs">
                  {new Date(notification.createdAt).toLocaleString(locale)}
                </time>
              </button>
            ))}
            {(hasNextPage || isFetchingNextPage) && (
              <div
                ref={loadMoreRef}
                aria-live="polite"
                className="text-muted-foreground flex items-center justify-center gap-2 py-3 text-sm"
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
    </div>
  );
}
