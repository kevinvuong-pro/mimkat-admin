'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Bell, Clock, GitFork, MessageCircle, LayoutDashboard } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  GENEALOGY_ROLE_LABELS,
  MEMBERSHIP_STATUS_LABELS,
} from '@/components/genealogy/genealogy-labels';
import { Skeleton } from '@/components/ui/skeleton';
import { useI18n } from '@/providers/i18n-provider';
import { hasPermission } from '@/lib/auth/permissions';
import { PageHeader } from '@/components/ui/page-header';
import { getErrorMessage } from '@/lib/api/error-handler';
import { EmptyState, ErrorState } from '@/components/ui/state-display';
import { GenealogyMonogram } from '@/components/genealogy/person-avatar';
import { listMyGenealogies, listMyJoinRequests } from '@/services/genealogy';
import { useChatUnreadStore } from '@/stores/chat-unread/chat-unread-provider';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';
import { Card, CardTitle, CardHeader, CardContent, CardDescription } from '@/components/ui/card';

export default function HomePage() {
  const { t } = useI18n();

  const currentUser = useCurrentUserStore((state) => state.currentUser);

  const notificationUnreadCount = useChatUnreadStore((state) => state.notificationUnreadCount);
  const unreadConversationCount = useChatUnreadStore((state) => state.unreadConversationCount);

  const myGenealogiesQuery = useQuery({
    queryKey: ['genealogies', 'mine', 'dashboard'],
    queryFn: () => listMyGenealogies({ page: 1, limit: 6 }),
  });
  const myRequestsQuery = useQuery({
    queryKey: ['genealogies', 'my-requests', 'dashboard'],
    queryFn: () => listMyJoinRequests({ page: 1, limit: 20 }),
  });
  const pendingJoinCountQuery = useQuery({
    queryKey: ['genealogies', 'my-requests', 'pending-count'],
    queryFn: () => listMyJoinRequests({ page: 1, limit: 1, status: 'PENDING' }),
  });

  const permissions = currentUser?.permissions ?? [];
  const canReadChat = hasPermission(permissions, 'chat', 'read');
  const canReadNotifications = hasPermission(permissions, 'notifications', 'read');

  const displayName = currentUser?.fullName || currentUser?.username || currentUser?.email || 'bạn';

  const genealogies = myGenealogiesQuery.data?.items ?? [];
  const totalGenealogies = myGenealogiesQuery.data?.meta.total ?? 0;
  const joinRequests = myRequestsQuery.data?.items ?? [];
  const pendingJoinCount = pendingJoinCountQuery.data?.meta.total ?? 0;

  const stats = [
    {
      icon: GitFork,
      href: '/genealogies',
      label: 'Gia phả đã tham gia',
      value: myGenealogiesQuery.isLoading ? '—' : totalGenealogies,
    },
    {
      icon: Clock,
      href: '/discover',
      label: 'Yêu cầu gia nhập chờ duyệt',
      value: pendingJoinCountQuery.isLoading ? '—' : pendingJoinCount,
    },
    ...(canReadChat
      ? [
          {
            href: '/messages',
            icon: MessageCircle,
            label: 'Tin nhắn chưa đọc',
            value: unreadConversationCount,
          },
        ]
      : []),
    ...(canReadNotifications
      ? [
          {
            icon: Bell,
            href: '/notifications',
            label: 'Thông báo chưa đọc',
            value: notificationUnreadCount,
          },
        ]
      : []),
  ];

  return (
    <div className="@container/main flex min-w-0 flex-col gap-6">
      <PageHeader
        title={`Xin chào, ${displayName}`}
        icon={<LayoutDashboard className="size-5" />}
        description="Theo dõi tổng quan các gia phả, yêu cầu tham gia và hoạt động của bạn."
      />

      {/* Live Stats Strip */}
      <div className="grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <Link href={stat.href} key={stat.label} className="group min-w-0">
              <Card className="hover:border-primary/40 h-full min-w-0 gap-0 py-0 transition-all hover:shadow-sm">
                <CardContent className="flex min-w-0 items-center justify-between gap-3 px-4 py-3.5">
                  <div className="min-w-0 flex-1">
                    <p className="text-muted-foreground truncate text-xs font-medium">
                      {stat.label}
                    </p>
                    <p className="text-foreground mt-2.5 text-2xl font-semibold tracking-tight tabular-nums">
                      {stat.value}
                    </p>
                  </div>
                  <div className="bg-primary/10 text-primary ring-primary/15 group-hover:bg-primary/15 flex size-10 shrink-0 items-center justify-center rounded-xl ring-1 transition-colors">
                    <Icon className="size-4.5" />
                  </div>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>

      <div className="grid min-w-0 items-stretch gap-6 lg:grid-cols-3">
        {/* Recent Genealogies */}
        <Card className="flex min-w-0 flex-col gap-0 overflow-hidden py-0 lg:col-span-2">
          <CardHeader className="flex min-h-18 flex-row items-center justify-between gap-2 border-b px-4 py-4 sm:px-5 [.border-b]:pb-4">
            <div className="min-w-0 flex-1 space-y-1">
              <CardTitle className="text-base">Gia phả của bạn</CardTitle>
              <CardDescription>Truy cập nhanh vào các cây gia phả gần đây.</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="p-4 sm:p-5">
            {myGenealogiesQuery.isLoading ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <Skeleton className="h-24 rounded-xl" />
                <Skeleton className="h-24 rounded-xl" />
              </div>
            ) : myGenealogiesQuery.isError ? (
              <ErrorState
                retryLabel={t.home.retry}
                title="Không thể tải danh sách gia phả"
                onRetry={() => void myGenealogiesQuery.refetch()}
                description={getErrorMessage(myGenealogiesQuery.error)}
              />
            ) : genealogies.length === 0 ? (
              <EmptyState
                icon={<GitFork className="size-5" />}
                title="Bạn chưa tham gia gia phả nào"
                description="Khám phá danh mục để gửi yêu cầu tham gia hoặc tạo gia phả mới nếu bạn có quyền quản trị."
                action={
                  <Button asChild size="sm" variant="outline">
                    <Link href="/discover">Khám phá gia phả</Link>
                  </Button>
                }
              />
            ) : (
              <div className="grid min-w-0 gap-3 sm:grid-cols-2">
                {genealogies.map((g) => (
                  <Link
                    key={g.id}
                    href={`/genealogies/${g.id}`}
                    className="bg-surface-elevated hover:border-primary/40 hover:bg-accent/40 group flex min-w-0 items-start gap-3.5 rounded-xl border p-4 transition-all hover:shadow-xs"
                  >
                    <GenealogyMonogram name={g.name} avatar={g.avatar} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="group-hover:text-primary truncate text-sm font-semibold transition-colors">
                          {g.name}
                        </p>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <Badge variant="secondary" className="text-[10px]">
                          {GENEALOGY_ROLE_LABELS[g.myRole]}
                        </Badge>
                        <span className="text-muted-foreground text-xs">
                          {g.personsCount} người • {g.membersCount} tài khoản
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Right column: Join Requests */}
        <Card className="flex min-w-0 flex-col gap-0 overflow-hidden py-0">
          <CardHeader className="flex min-h-18 flex-row items-center justify-between gap-2 border-b px-4 py-4 sm:px-5 [.border-b]:pb-4">
            <div className="min-w-0 flex-1 space-y-1">
              <CardTitle className="text-base">Yêu cầu gia nhập gần đây</CardTitle>
              <CardDescription>Trạng thái các yêu cầu bạn đã gửi.</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="flex-1 p-4">
            {myRequestsQuery.isLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : myRequestsQuery.isError ? (
              <ErrorState
                retryLabel={t.home.retry}
                title="Không thể tải yêu cầu gia nhập"
                onRetry={() => void myRequestsQuery.refetch()}
                description={getErrorMessage(myRequestsQuery.error)}
              />
            ) : joinRequests.length === 0 ? (
              <p className="text-muted-foreground py-4 text-center text-xs">
                Chưa có yêu cầu gia nhập nào.
              </p>
            ) : (
              <div className="max-h-[250px] space-y-2.5 overflow-y-auto pr-1">
                {joinRequests.map((req) => (
                  <div
                    key={req.id}
                    className="flex min-w-0 items-center justify-between gap-2 rounded-lg border px-3 py-2.5"
                  >
                    <span className="min-w-0 truncate text-sm font-medium">
                      {req.genealogy?.name || 'Gia phả'}
                    </span>
                    <Badge variant="outline" className="shrink-0 text-[10px]">
                      {MEMBERSHIP_STATUS_LABELS[req.status]}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
