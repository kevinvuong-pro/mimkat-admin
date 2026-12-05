'use client';

import { toast } from 'sonner';
import { useRouter } from 'next/navigation';
import { Bell, BellOff, Loader2 } from 'lucide-react';
import { useState, useEffect, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import {
  revokeFcmToken,
  registerFcmToken,
  listNotifications,
  createNotification,
  markNotificationRead,
  getUnreadNotificationCount,
} from '@/services/notifications';
import { listUsers } from '@/services/rbac';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  removePushToken,
  isPushConfigured,
  requestPushToken,
  getExistingPushToken,
} from '@/lib/notifications/firebase-messaging';
import { hasPermission } from '@/lib/auth/permissions';
import { useChatUnreadStore } from '@/stores/chat-unread/chat-unread-provider';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';
import { Card, CardTitle, CardHeader, CardContent, CardDescription } from '@/components/ui/card';

const PUSH_DISABLED_KEY = 'mimkat-admin-push-disabled';

export function NotificationCenter() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const [url, setUrl] = useState('');
  const [page, setPage] = useState(1);
  const [body, setBody] = useState('');
  const [title, setTitle] = useState('');
  const [search, setSearch] = useState('');
  const [type, setType] = useState('announcement');
  const [pushEnabled, setPushEnabled] = useState(false);
  const [isPushUpdating, setIsPushUpdating] = useState(false);
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [permission, setPermission] = useState<NotificationPermission>('default');

  const setNotificationUnreadCount = useChatUnreadStore(
    (state) => state.setNotificationUnreadCount,
  );

  const refreshNotificationUnreadCount = useCallback(async () => {
    try {
      const result = await getUnreadNotificationCount();
      setNotificationUnreadCount(result?.unreadCount ?? 0);
    } catch {
      // swallow lỗi mạng, badge sẽ được khôi phục sau lần kết nối lại
    }
  }, [setNotificationUnreadCount]);

  const permissions = useCurrentUserStore((state) => state.currentUser?.permissions ?? []);
  const canSend = hasPermission(permissions, 'notifications', 'create');
  const canReadUsers = hasPermission(permissions, 'users', 'read');
  const configured = isPushConfigured();

  const notificationsQuery = useQuery({
    queryKey: ['notifications', page],
    queryFn: () => listNotifications({ page, limit: 10 }),
  });
  const recipientsSearchMutation = useMutation({
    mutationFn: (searchTerm: string) => listUsers({ page: 1, limit: 100, search: searchTerm }),
  });
  const searchRecipients = recipientsSearchMutation.mutate;

  const markReadMutation = useMutation({
    mutationFn: markNotificationRead,
    onError: (error) => toast.error(error.message),
    onSuccess: async () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      await refreshNotificationUnreadCount();
    },
  });
  const sendMutation = useMutation({
    mutationFn: createNotification,
    onError: (error) => toast.error(error.message),
    onSuccess: async (result) => {
      toast.success(`Notification saved for ${result.created} user(s)`);
      setSelectedUserIds([]);
      setTitle('');
      setBody('');
      setUrl('');

      await queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (!configured || Notification.permission !== 'granted') return;
    try {
      if (window.localStorage.getItem(PUSH_DISABLED_KEY) === 'true') return;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not read push preference');
      return;
    }

    let active = true;
    getExistingPushToken()
      .then(async (token) => {
        if (!token) return;
        await registerFcmToken({
          token,
          platform: 'WEB',
          deviceType: 'web',
          deviceName: navigator.userAgent.slice(0, 100),
          userAgent: navigator.userAgent.slice(0, 1024),
        });
        window.localStorage.removeItem(PUSH_DISABLED_KEY);
        if (active) setPushEnabled(true);
      })
      .catch((error: Error) => {
        if (active) toast.error(error.message);
      });

    return () => {
      active = false;
    };
  }, [configured]);

  useEffect(() => {
    if (canSend && canReadUsers) searchRecipients('');
  }, [canReadUsers, canSend, searchRecipients]);

  const enablePush = async () => {
    setIsPushUpdating(true);
    try {
      const token = await requestPushToken();
      await registerFcmToken({
        token,
        platform: 'WEB',
        deviceType: 'web',
        deviceName: navigator.userAgent.slice(0, 100),
        userAgent: navigator.userAgent.slice(0, 1024),
      });
      window.localStorage.removeItem(PUSH_DISABLED_KEY);
      setPermission(Notification.permission);
      setPushEnabled(true);
      toast.success('Push notifications enabled');
    } catch (error) {
      if ('Notification' in window) setPermission(Notification.permission);
      toast.error(error instanceof Error ? error.message : 'Could not enable push notifications');
    } finally {
      setIsPushUpdating(false);
    }
  };

  const disablePush = async () => {
    setIsPushUpdating(true);
    try {
      const token = await getExistingPushToken();
      if (token) await revokeFcmToken({ token });
      window.localStorage.setItem(PUSH_DISABLED_KEY, 'true');
      setPushEnabled(false);
      if (token) await removePushToken();
      toast.success('Push notifications disabled');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not disable push notifications');
    } finally {
      setIsPushUpdating(false);
    }
  };

  const toggleRecipient = (userId: string) => {
    if (!selectedUserIds.includes(userId) && selectedUserIds.length >= 500) {
      toast.error('You can select up to 500 users per notification');
      return;
    }

    setSelectedUserIds((selected) =>
      selected.includes(userId) ? selected.filter((id) => id !== userId) : [...selected, userId],
    );
  };

  const submitNotification = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    sendMutation.mutate({
      body: body.trim(),
      type: type.trim(),
      title: title.trim(),
      userIds: selectedUserIds,
      ...(url.trim() && { url: url.trim() }),
    });
  };

  const pageData = notificationsQuery.data;

  return (
    <main className="@container/main flex w-full flex-col gap-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Notifications</h1>
        <p className="text-muted-foreground text-sm">
          Receive push notifications and review messages sent to your account.
        </p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>Push notifications</CardTitle>
          <CardDescription>
            Notifications work in this browser and in an installed Mimkat Admin PWA.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col items-start gap-3">
          {!configured && (
            <p className="text-muted-foreground text-sm">
              Firebase web push is not configured for this application.
            </p>
          )}
          {permission === 'denied' && (
            <p className="text-muted-foreground text-sm">
              Notifications are blocked in browser settings. Allow them there before enabling push.
            </p>
          )}
          <Button
            type="button"
            variant={pushEnabled ? 'outline' : 'default'}
            onClick={() => void (pushEnabled ? disablePush() : enablePush())}
            disabled={isPushUpdating || !configured || permission === 'denied'}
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
                ? 'Disabling push...'
                : 'Enabling push...'
              : pushEnabled
                ? 'Disable push'
                : 'Enable push'}
          </Button>
        </CardContent>
      </Card>

      {canSend && (
        <Card>
          <CardHeader>
            <CardTitle>Send a notification</CardTitle>
            <CardDescription>
              The message is saved to each recipient&apos;s inbox and delivered to active devices.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!canReadUsers ? (
              <p role="alert" className="text-destructive text-sm">
                The users/read permission is required to select recipients.
              </p>
            ) : (
              <form className="space-y-4" onSubmit={submitNotification}>
                <div className="space-y-2">
                  <label htmlFor="notification-recipient-search" className="text-sm font-medium">
                    Recipients
                  </label>
                  <Input
                    id="notification-recipient-search"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key !== 'Enter') return;
                      event.preventDefault();
                      searchRecipients(search.trim());
                    }}
                    placeholder="Search users by name, username, or email"
                  />
                  {recipientsSearchMutation.isPending && (
                    <div className="max-h-48 space-y-1 overflow-y-auto rounded-md border p-2">
                      <p className="text-muted-foreground p-2 text-sm">Loading users...</p>
                    </div>
                  )}
                  {recipientsSearchMutation.isError && (
                    <div className="max-h-48 space-y-1 overflow-y-auto rounded-md border p-2">
                      <p role="alert" className="text-destructive p-2 text-sm">
                        {recipientsSearchMutation.error.message}
                      </p>
                    </div>
                  )}
                  {recipientsSearchMutation.data?.items.length === 0 ? (
                    <div className="max-h-48 space-y-1 overflow-y-auto rounded-md border p-2">
                      <p className="text-muted-foreground p-2 text-sm">No matching users.</p>
                    </div>
                  ) : (
                    <>
                      <div className="max-h-48 space-y-1 overflow-y-auto rounded-md border p-2">
                        {recipientsSearchMutation.data?.items.map((user) => (
                          <label
                            key={user.id}
                            className="hover:bg-muted flex items-center gap-2 rounded p-2 text-sm"
                          >
                            <input
                              type="checkbox"
                              checked={selectedUserIds.includes(user.id)}
                              onChange={() => toggleRecipient(user.id)}
                            />
                            <span>{user.fullName || user.username || user.email}</span>
                            <span className="text-muted-foreground ml-auto">{user.email}</span>
                          </label>
                        ))}
                      </div>
                      <p className="text-muted-foreground text-xs">
                        {selectedUserIds.length
                          ? `${selectedUserIds.length} selected (maximum 500 per send)`
                          : 'No users selected: send to all active users with an FCM token.'}
                      </p>
                    </>
                  )}
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="space-y-2 text-sm font-medium">
                    Title
                    <Input
                      value={title}
                      onChange={(event) => setTitle(event.target.value)}
                      maxLength={120}
                      required
                    />
                  </label>
                  <label className="space-y-2 text-sm font-medium">
                    Type
                    <Input
                      value={type}
                      onChange={(event) => setType(event.target.value)}
                      pattern="[a-z0-9._\-]{1,60}"
                      maxLength={60}
                      required
                    />
                  </label>
                </div>
                <label className="block space-y-2 text-sm font-medium">
                  Message
                  <textarea
                    className="border-input bg-background min-h-24 w-full rounded-md border px-3 py-2 text-sm"
                    value={body}
                    onChange={(event) => setBody(event.target.value)}
                    maxLength={4000}
                    required
                  />
                </label>
                <label className="block space-y-2 text-sm font-medium">
                  In-app destination (same-origin path)
                  <Input
                    value={url}
                    onChange={(event) => setUrl(event.target.value)}
                    placeholder="/home"
                    pattern="/(?!/).*"
                    maxLength={256}
                  />
                </label>
                <Button
                  type="submit"
                  disabled={sendMutation.isPending || !title.trim() || !type.trim() || !body.trim()}
                >
                  {sendMutation.isPending && <Loader2 className="animate-spin" />}
                  {selectedUserIds.length
                    ? `Send to ${selectedUserIds.length} selected user(s)`
                    : 'Send to all users with push'}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Your inbox</CardTitle>
          <CardDescription>Notifications sent to your Mimkat Admin account.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {notificationsQuery.isPending && (
            <div className="text-muted-foreground flex items-center gap-2 text-sm">
              <Loader2 className="size-4 animate-spin" /> Loading notifications
            </div>
          )}
          {notificationsQuery.isError && (
            <p role="alert" className="text-destructive text-sm">
              {notificationsQuery.error.message}
            </p>
          )}
          {pageData?.items.length === 0 && (
            <p className="text-muted-foreground text-sm">You have no notifications yet.</p>
          )}
          {pageData?.items.map((notification) => (
            <button
              key={notification.id}
              type="button"
              className="hover:bg-muted/50 w-full rounded-md border p-4 text-left"
              onClick={() => {
                if (!notification.readAt)
                  markReadMutation.mutate({ notificationId: notification.id });
                if (notification.url) router.push(notification.url);
              }}
            >
              <div className="flex items-start justify-between gap-4">
                <span className="font-medium">{notification.title}</span>
                {!notification.readAt && (
                  <span
                    className="bg-primary mt-1 size-2 shrink-0 rounded-full"
                    aria-label="Unread"
                  />
                )}
              </div>
              {notification.body && (
                <p className="text-muted-foreground mt-1 text-sm">{notification.body}</p>
              )}
              <time className="text-muted-foreground mt-2 block text-xs">
                {new Date(notification.createdAt).toLocaleString()}
              </time>
            </button>
          ))}
          {pageData && (
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground text-sm">
                Page {pageData.meta.page} of {pageData.meta.totalPages || 1}
              </span>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!pageData.meta.hasPreviousPage}
                  onClick={() => setPage((current) => current - 1)}
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!pageData.meta.hasNextPage}
                  onClick={() => setPage((current) => current + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
