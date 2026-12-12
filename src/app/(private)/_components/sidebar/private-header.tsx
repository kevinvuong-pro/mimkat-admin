'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bell, Monitor, MessageCircle, LayoutDashboard } from 'lucide-react';

import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { LayoutControls } from './layout-controls';
import { useI18n } from '@/providers/i18n-provider';
import { Separator } from '@/components/ui/separator';
import { hasPermission } from '@/lib/auth/permissions';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { MobileProfileLink } from '@/components/profile/mobile-profile-link';
import { useChatUnreadStore } from '@/stores/chat-unread/chat-unread-provider';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';

export function PrivateHeader() {
  const { t } = useI18n();
  const pathname = usePathname();
  const currentUser = useCurrentUserStore((state) => state.currentUser);
  const unreadConversationCount = useChatUnreadStore((state) => state.unreadConversationCount);
  const notificationUnreadCount = useChatUnreadStore((state) => state.notificationUnreadCount);

  const permissions = currentUser?.permissions ?? [];
  const canReadChat = hasPermission(permissions, 'chat', 'read');
  const canReadNotifications = hasPermission(permissions, 'notifications', 'read');

  const routeTitle = pathname.startsWith('/home')
    ? t.sidebar.home
    : pathname.startsWith('/messages')
      ? t.sidebar.messages
      : pathname.startsWith('/notifications')
        ? t.sidebar.notifications
        : pathname.startsWith('/access-control')
          ? t.sidebar.accessControl
          : pathname.startsWith('/sessions')
            ? t.sessions.title
            : t.home.profile;

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header
      className={cn(
        'bg-background/85 flex h-12 shrink-0 items-center gap-2 border-b backdrop-blur-md transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12',
        '[html[data-navbar-style=sticky]_&]:bg-background/80 [html[data-navbar-style=sticky]_&]:sticky [html[data-navbar-style=sticky]_&]:top-0 [html[data-navbar-style=sticky]_&]:z-50 [html[data-navbar-style=sticky]_&]:overflow-hidden [html[data-navbar-style=sticky]_&]:rounded-t-[inherit] [html[data-navbar-style=sticky]_&]:backdrop-blur-md',
      )}
    >
      <div className="relative flex w-full items-center justify-between px-3 sm:px-4 lg:px-6">
        <div className="flex min-w-0 items-center gap-2">
          <SidebarTrigger className="-ml-1" />
          <Separator orientation="vertical" className="hidden h-4 md:block" />
          <span className="text-foreground/90 hidden truncate text-sm font-medium tracking-tight md:block">
            {routeTitle}
          </span>
        </div>
        <div className="flex flex-1 items-center justify-evenly md:hidden">
          <Button
            asChild
            size="icon-sm"
            variant="ghost"
            className={cn(isActive('/home') && 'bg-accent text-foreground')}
          >
            <Link href="/home" prefetch={false} aria-label={t.sidebar.home}>
              <LayoutDashboard />
            </Link>
          </Button>
          {canReadChat && (
            <Button
              asChild
              size="icon-sm"
              variant="ghost"
              className={cn('relative', isActive('/messages') && 'bg-accent text-foreground')}
            >
              <Link href="/messages" prefetch={false} aria-label={t.sidebar.messages}>
                <MessageCircle />
                {unreadConversationCount > 0 && (
                  <span className="bg-destructive ring-background absolute top-1 right-1 size-2 rounded-full ring-2" />
                )}
              </Link>
            </Button>
          )}
          {canReadNotifications && (
            <Button
              asChild
              size="icon-sm"
              variant="ghost"
              className={cn('relative', isActive('/notifications') && 'bg-accent text-foreground')}
            >
              <Link href="/notifications" prefetch={false} aria-label={t.sidebar.notifications}>
                <Bell />
                {notificationUnreadCount > 0 && (
                  <span className="bg-destructive ring-background absolute top-1 right-1 size-2 rounded-full ring-2" />
                )}
              </Link>
            </Button>
          )}
          <Button
            asChild
            size="icon-sm"
            variant="ghost"
            className={cn(isActive('/sessions') && 'bg-accent text-foreground')}
          >
            <Link href="/sessions" prefetch={false} aria-label={t.sessions.title}>
              <Monitor />
            </Link>
          </Button>
          <MobileProfileLink />
        </div>
        <div className="flex items-center gap-2">
          <LayoutControls />
        </div>
      </div>
    </header>
  );
}
