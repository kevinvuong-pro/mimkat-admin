'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bell, User, Monitor, ShieldCheck, MessageCircle, LayoutDashboard } from 'lucide-react';

import { cn } from '@/lib/utils';
import { useI18n } from '@/providers/i18n-provider';
import { hasPermission } from '@/lib/auth/permissions';
import { useChatUnreadStore } from '@/stores/chat-unread/chat-unread-provider';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';

export function MobileBottomNav() {
  const pathname = usePathname();

  const { t } = useI18n();

  const currentUser = useCurrentUserStore((state) => state.currentUser);

  const notificationUnreadCount = useChatUnreadStore((state) => state.notificationUnreadCount);
  const unreadConversationCount = useChatUnreadStore((state) => state.unreadConversationCount);

  const permissions = currentUser?.permissions ?? [];
  const canReadChat = hasPermission(permissions, 'chat', 'read');
  const canReadRoles = hasPermission(permissions, 'roles', 'read');
  const canReadNotifications = hasPermission(permissions, 'notifications', 'read');
  const profileIdentifier = currentUser?.username || currentUser?.id;
  const profileHref = profileIdentifier ? `/${profileIdentifier}` : '/home';

  const items = [
    {
      badge: 0,
      href: '/home',
      icon: LayoutDashboard,
      label: t.sidebar.home,
      active: pathname === '/home',
    },
    ...(canReadChat
      ? [
          {
            href: '/messages',
            icon: MessageCircle,
            label: t.sidebar.messages,
            badge: unreadConversationCount,
            active: pathname.startsWith('/messages'),
          },
        ]
      : []),
    ...(canReadNotifications
      ? [
          {
            icon: Bell,
            href: '/notifications',
            badge: notificationUnreadCount,
            label: t.sidebar.notifications,
            active: pathname.startsWith('/notifications'),
          },
        ]
      : []),
    ...(canReadRoles
      ? [
          {
            badge: 0,
            icon: ShieldCheck,
            href: '/access-control',
            label: t.sidebar.accessControl,
            active: pathname.startsWith('/access-control'),
          },
        ]
      : [
          {
            badge: 0,
            icon: Monitor,
            href: '/sessions',
            label: t.home.sessions,
            active: pathname.startsWith('/sessions'),
          },
        ]),
    {
      badge: 0,
      icon: User,
      href: profileHref,
      label: t.home.profile,
      active:
        Boolean(profileIdentifier) &&
        (pathname === `/${profileIdentifier}` || pathname === `/${currentUser?.id}`),
    },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="pb-safe bg-background/95 border-border/80 fixed inset-x-0 bottom-0 z-40 border-t backdrop-blur-md md:hidden"
    >
      <div className="mx-auto flex h-14 max-w-lg items-stretch justify-around px-1">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch={false}
              aria-current={item.active ? 'page' : undefined}
              className={cn(
                'relative flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[10px] font-medium transition-colors',
                item.active ? 'text-primary' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <span className="relative flex items-center justify-center">
                <Icon className="size-5" strokeWidth={item.active ? 2.25 : 1.75} />
                {item.badge > 0 && (
                  <span className="bg-destructive text-destructive-foreground ring-background absolute -top-1.5 -right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-semibold tabular-nums ring-2">
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
              </span>
              <span className="max-w-full truncate leading-tight">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
