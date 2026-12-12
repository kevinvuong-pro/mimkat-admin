'use client';

import { toast } from 'sonner';
import { useRouter } from 'next/navigation';
import { useRef, useState, useEffect, useCallback } from 'react';
import { useMutation, useQueryClient, useInfiniteQuery } from '@tanstack/react-query';
import { X, Bell, Send, Search, BellOff, Loader2, ArrowUpRight, CheckCircle2 } from 'lucide-react';

import {
  Sheet,
  SheetTitle,
  SheetFooter,
  SheetHeader,
  SheetContent,
  SheetDescription,
} from '@/components/ui/sheet';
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
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  removePushToken,
  isPushConfigured,
  requestPushToken,
  getExistingPushToken,
} from '@/lib/notifications/firebase-messaging';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useI18n } from '@/providers/i18n-provider';
import { hasPermission } from '@/lib/auth/permissions';
import { PageHeader } from '@/components/ui/page-header';
import { toggleListItem, resolveSameOriginPath } from '@/lib/utils';
import { EmptyState, ErrorState } from '@/components/ui/state-display';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { useChatUnreadStore } from '@/stores/chat-unread/chat-unread-provider';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';
import { Card, CardTitle, CardHeader, CardContent, CardDescription } from '@/components/ui/card';

type InboxFilter = 'all' | 'unread';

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
  const [composeOpen, setComposeOpen] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [isPushUpdating, setIsPushUpdating] = useState(false);
  const [inboxFilter, setInboxFilter] = useState<InboxFilter>('all');
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [permission, setPermission] = useState<NotificationPermission>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'default',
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
  const recipientsSearchMutation = useMutation({
    mutationFn: (searchTerm: string) =>
      listUsers({ page: 1, limit: 100, isActive: true, search: searchTerm }),
  });
  const sendMutation = useMutation({
    onError: (error) => toast.error(error.message),
    mutationFn: createNotification,
    onSuccess: async (result) => {
      toast.success(t.notifications.savedForUsers.replace('{count}', String(result.created)));
      setSendToAll(true);
      setSelectedUserIds([]);
      setTitle('');
      setBody('');
      setUrl('');
      setComposeOpen(false);

      await queryClient.invalidateQueries({ queryKey: ['notifications'] });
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
    if (composeOpen && !sendToAll && canSend && canReadUsers && recipientsSearchMutation.isIdle) {
      searchRecipients('');
    }
  }, [
    composeOpen,
    sendToAll,
    canReadUsers,
    canSend,
    recipientsSearchMutation.isIdle,
    searchRecipients,
  ]);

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

  const handleInboxFilterChange = (nextFilter: InboxFilter) => {
    setInboxFilter(nextFilter);
    inboxScrollRef.current?.scrollTo({ top: 0 });
  };

  const recipientItems = recipientsSearchMutation.data?.items.filter(
    (user) => user.id !== currentUserId,
  );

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
                      className={`hover:bg-muted/50 group flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors sm:px-5 ${
                        isUnread ? 'bg-primary/[0.03]' : ''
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
                            {new Date(notification.createdAt).toLocaleString(locale)}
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
                            <span className="text-primary inline-flex items-center gap-0.5 text-xs font-medium opacity-80 group-hover:opacity-100">
                              {notification.url}
                              <ArrowUpRight className="size-3" />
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
        <Sheet
          open={composeOpen}
          onOpenChange={(open) => {
            if (!open && sendMutation.isPending) return;
            setComposeOpen(open);
          }}
        >
          <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-lg">
            <SheetHeader className="border-b px-5 py-4 pr-10">
              <SheetTitle className="text-base">{t.notifications.sendTitle}</SheetTitle>
              <SheetDescription className="text-xs">
                {t.notifications.sendDescription}
              </SheetDescription>
            </SheetHeader>

            {!canReadUsers ? (
              <div className="p-5">
                <p role="alert" className="text-destructive text-sm">
                  {t.notifications.readUsersRequired}
                </p>
              </div>
            ) : (
              <form
                onSubmit={submitNotification}
                id="compose-notification-form"
                className="flex min-h-0 flex-1 flex-col"
              >
                <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="notification-recipient-search"
                        className="text-xs font-semibold tracking-wide uppercase"
                      >
                        {t.notifications.recipients}
                      </label>
                      <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
                        <input
                          type="checkbox"
                          checked={sendToAll}
                          className="accent-primary size-4 rounded"
                          onChange={(event) => setSendToAll(event.target.checked)}
                        />
                        <span>{t.notifications.sendToAllLabel}</span>
                      </label>
                    </div>

                    {!sendToAll && (
                      <div className="space-y-2">
                        <div className="relative">
                          <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
                          <Input
                            value={search}
                            className="pr-8 pl-8"
                            id="notification-recipient-search"
                            placeholder={t.notifications.searchPlaceholder}
                            onChange={(event) => setSearch(event.target.value)}
                            onKeyDown={(event) => {
                              if (event.key !== 'Enter') return;
                              event.preventDefault();
                              const trimmed = search.trim();
                              if (!trimmed) return;
                              searchRecipients(trimmed);
                            }}
                          />
                          {search && (
                            <button
                              type="button"
                              aria-label={t.accessControl.clearSearch}
                              className="text-muted-foreground hover:text-foreground absolute top-1/2 right-2 -translate-y-1/2 rounded-xs p-0.5"
                              onClick={() => {
                                setSearch('');
                                searchRecipients('');
                              }}
                            >
                              <X className="size-3.5" />
                            </button>
                          )}
                        </div>
                        {recipientsSearchMutation.isPending && (
                          <div className="space-y-2 rounded-lg border p-3">
                            <Skeleton className="h-7 w-full" />
                            <Skeleton className="h-7 w-full" />
                          </div>
                        )}
                        {recipientsSearchMutation.isError && (
                          <div className="rounded-lg border p-3">
                            <p role="alert" className="text-destructive text-sm">
                              {recipientsSearchMutation.error.message}
                            </p>
                          </div>
                        )}
                        {recipientItems &&
                          (recipientItems.length === 0 ? (
                            <div className="rounded-lg border p-4 text-center">
                              <p className="text-muted-foreground text-sm">
                                {t.notifications.noMatchingUsers}
                              </p>
                            </div>
                          ) : (
                            <>
                              <div className="max-h-66 divide-y overflow-y-auto rounded-lg border">
                                {recipientItems.map((user) => {
                                  const checked = selectedUserIds.includes(user.id);
                                  return (
                                    <label
                                      key={user.id}
                                      className={`hover:bg-muted/60 flex cursor-pointer items-center gap-2.5 px-3 py-2 text-sm transition-colors ${
                                        checked ? 'bg-primary/5' : ''
                                      }`}
                                    >
                                      <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={() => toggleRecipient(user.id)}
                                        className="accent-primary size-4 shrink-0"
                                      />
                                      <Avatar className="size-6 shrink-0">
                                        <AvatarImage
                                          src={user.avatar || '/images/default-avatar.png'}
                                          alt={user.fullName || user.username || user.email}
                                        />
                                        <AvatarFallback className="text-[10px]">
                                          {(user.fullName ||
                                            user.username ||
                                            user.email)[0]?.toUpperCase() || '?'}
                                        </AvatarFallback>
                                      </Avatar>
                                      <div className="min-w-0 flex-1">
                                        <p className="truncate text-sm font-medium">
                                          {user.fullName || user.username || user.email}
                                        </p>
                                        <p className="text-muted-foreground truncate text-xs">
                                          {user.email}
                                        </p>
                                      </div>
                                    </label>
                                  );
                                })}
                              </div>
                              {selectedUserIds.length > 0 && (
                                <p className="text-muted-foreground text-xs tabular-nums">
                                  {t.notifications.selectedSummary.replace(
                                    '{count}',
                                    String(selectedUserIds.length),
                                  )}
                                </p>
                              )}
                            </>
                          ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-3.5">
                    <label className="flex flex-col gap-1.5 text-sm font-medium">
                      {t.notifications.fieldTitle}
                      <Input
                        required
                        value={title}
                        maxLength={120}
                        onChange={(event) => setTitle(event.target.value)}
                      />
                    </label>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="flex flex-col gap-1.5 text-sm font-medium">
                        {t.notifications.fieldType}
                        <Input
                          required
                          value={type}
                          maxLength={60}
                          pattern="[a-z0-9._\-]{1,60}"
                          className="font-mono text-sm"
                          onChange={(event) => setType(event.target.value)}
                        />
                      </label>
                      <label className="flex flex-col gap-1.5 text-sm font-medium">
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
                      <Textarea
                        required
                        value={body}
                        maxLength={4000}
                        className="min-h-28"
                        onChange={(event) => setBody(event.target.value)}
                      />
                    </label>
                  </div>
                </div>

                <SheetFooter className="flex-row items-center justify-end gap-2 border-t px-5 py-3.5">
                  <Button
                    size="sm"
                    type="button"
                    variant="outline"
                    disabled={sendMutation.isPending}
                    onClick={() => setComposeOpen(false)}
                  >
                    {t.home.cancel}
                  </Button>
                  <Button
                    size="sm"
                    type="submit"
                    disabled={
                      sendMutation.isPending ||
                      !title.trim() ||
                      !type.trim() ||
                      !body.trim() ||
                      (!sendToAll && selectedUserIds.length === 0)
                    }
                  >
                    {sendMutation.isPending ? (
                      <Loader2 className="animate-spin" />
                    ) : (
                      <Send className="size-3.5" />
                    )}
                    {sendToAll
                      ? t.notifications.sendToAll
                      : selectedUserIds.length
                        ? t.notifications.sendToSelected.replace(
                            '{count}',
                            String(selectedUserIds.length),
                          )
                        : t.notifications.sendNotification}
                  </Button>
                </SheetFooter>
              </form>
            )}
          </SheetContent>
        </Sheet>
      )}
    </div>
  );
}
