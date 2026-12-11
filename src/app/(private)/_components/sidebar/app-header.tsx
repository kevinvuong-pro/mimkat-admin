'use client';

import {
  Sun,
  Bell,
  Moon,
  User,
  Search,
  Monitor,
  ShieldCheck,
  ChevronRight,
  MessageCircle,
  LayoutDashboard,
} from 'lucide-react';
import Link from 'next/link';
import { Command } from 'cmdk';
import { useMemo, useState, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';

import { Button } from '@/components/ui/button';
import { LayoutControls } from './layout-controls';
import { useI18n } from '@/providers/i18n-provider';
import { hasPermission } from '@/lib/auth/permissions';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { persistPreference } from '@/lib/preferences/preferences-storage';
import { useChatUnreadStore } from '@/stores/chat-unread/chat-unread-provider';
import { usePreferencesStore } from '@/stores/preferences/preferences-provider';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';
import { Dialog, DialogTitle, DialogContent, DialogDescription } from '@/components/ui/dialog';

export function AppHeader() {
  const router = useRouter();

  const pathname = usePathname();

  const { t } = useI18n();

  const [commandOpen, setCommandOpen] = useState(false);

  const currentUser = useCurrentUserStore((state) => state.currentUser);

  const notificationUnreadCount = useChatUnreadStore((state) => state.notificationUnreadCount);
  const unreadConversationCount = useChatUnreadStore((state) => state.unreadConversationCount);

  const setThemeMode = usePreferencesStore((s) => s.setThemeMode);
  const resolvedThemeMode = usePreferencesStore((s) => s.resolvedThemeMode);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setCommandOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const currentPageLabel = useMemo(() => {
    if (pathname === '/home') return t.sidebar.home;
    if (pathname.startsWith('/messages')) return t.sidebar.messages;
    if (pathname.startsWith('/notifications')) return t.sidebar.notifications;
    if (pathname.startsWith('/access-control')) return t.sidebar.accessControl;
    if (pathname.startsWith('/sessions')) return t.home.sessions;
    return t.home.profile;
  }, [pathname, t]);

  const permissions = currentUser?.permissions ?? [];
  const canReadChat = hasPermission(permissions, 'chat', 'read');
  const canReadRoles = hasPermission(permissions, 'roles', 'read');
  const canReadNotifications = hasPermission(permissions, 'notifications', 'read');
  const profileIdentifier = currentUser?.username || currentUser?.id;
  const profileHref = profileIdentifier ? `/${profileIdentifier}` : '/home';

  const isDark = resolvedThemeMode === 'dark';

  const handleToggleTheme = () => {
    const nextMode = isDark ? 'light' : 'dark';
    setThemeMode(nextMode);
    persistPreference('theme_mode', nextMode);
  };

  const navigate = (href: string) => {
    setCommandOpen(false);
    router.push(href);
  };

  return (
    <>
      <header className="pt-safe border-border/70 [html[data-navbar-style=sticky]_&]:bg-background/80 flex min-h-12 shrink-0 items-center border-b transition-[width,height] ease-linear [html[data-navbar-style=sticky]_&]:sticky [html[data-navbar-style=sticky]_&]:top-0 [html[data-navbar-style=sticky]_&]:z-40 [html[data-navbar-style=sticky]_&]:rounded-t-[inherit] [html[data-navbar-style=sticky]_&]:backdrop-blur-md">
        <div className="flex h-12 w-full items-center justify-between gap-2 px-3 sm:px-4 lg:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <SidebarTrigger className="-ml-1 shrink-0" />
            <div aria-hidden="true" className="bg-border hidden h-4 w-px sm:block" />
            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-sm">
              <Link
                href="/home"
                prefetch={false}
                className="text-muted-foreground hover:text-foreground hidden shrink-0 transition-colors sm:inline"
              >
                Mimkat
              </Link>
              <ChevronRight className="text-muted-foreground/60 hidden size-3.5 shrink-0 sm:inline" />
              <span className="text-foreground truncate font-medium">{currentPageLabel}</span>
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            <Button
              size="sm"
              type="button"
              variant="outline"
              aria-label={t.shell.searchTrigger}
              onClick={() => setCommandOpen(true)}
              className="text-muted-foreground hover:text-foreground hidden h-8 w-44 justify-between gap-2 px-2.5 text-xs font-normal shadow-none md:inline-flex lg:w-56"
            >
              <span className="flex items-center gap-1.5 truncate">
                <Search className="size-3.5 shrink-0" />
                <span className="truncate">{t.shell.searchTrigger}</span>
              </span>
              <kbd className="bg-muted text-muted-foreground pointer-events-none inline-flex h-5 items-center rounded border px-1.5 font-mono text-[10px] font-medium select-none">
                ⌘K
              </kbd>
            </Button>

            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              className="md:hidden"
              aria-label={t.shell.searchTrigger}
              onClick={() => setCommandOpen(true)}
            >
              <Search className="size-4" />
            </Button>

            {canReadNotifications && (
              <Button
                asChild
                size="icon-sm"
                variant="ghost"
                className="relative"
                aria-label={t.sidebar.notifications}
              >
                <Link prefetch={false} href="/notifications">
                  <Bell className="size-4" />
                  {notificationUnreadCount > 0 && (
                    <span className="bg-destructive ring-background absolute top-1.5 right-1.5 size-2 rounded-full ring-2" />
                  )}
                </Link>
              </Button>
            )}

            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              onClick={handleToggleTheme}
              title={isDark ? t.shell.switchToLight : t.shell.switchToDark}
              aria-label={isDark ? t.shell.switchToLight : t.shell.switchToDark}
            >
              {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </Button>

            <LayoutControls />
          </div>
        </div>
      </header>

      <Dialog open={commandOpen} onOpenChange={setCommandOpen}>
        <DialogContent
          showCloseButton={false}
          className="overflow-hidden p-0 shadow-xl sm:max-w-lg"
        >
          <DialogTitle className="sr-only">{t.shell.searchTrigger}</DialogTitle>
          <DialogDescription className="sr-only">{t.shell.searchPlaceholder}</DialogDescription>
          <Command className="bg-popover text-popover-foreground flex h-full w-full flex-col overflow-hidden rounded-lg">
            <div className="flex items-center border-b px-3">
              <Search className="text-muted-foreground mr-2 size-4 shrink-0" />
              <Command.Input
                placeholder={t.shell.searchPlaceholder}
                className="placeholder:text-muted-foreground flex h-11 w-full bg-transparent py-3 text-sm outline-none disabled:cursor-not-allowed disabled:opacity-50"
              />
            </div>
            <Command.List className="max-h-72 overflow-y-auto p-1.5">
              <Command.Empty className="text-muted-foreground py-8 text-center text-sm">
                {t.shell.noResults}
              </Command.Empty>
              <Command.Group
                heading={t.shell.navigationGroup}
                className="[&_[cmdk-group-heading]]:text-muted-foreground [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-medium"
              >
                <Command.Item
                  onSelect={() => navigate('/home')}
                  value={`${t.sidebar.home} home dashboard`}
                  className="data-[selected=true]:bg-accent data-[selected=true]:text-accent-foreground flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-sm select-none"
                >
                  <LayoutDashboard className="text-muted-foreground size-4" />
                  <span>{t.sidebar.home}</span>
                </Command.Item>
                {canReadChat && (
                  <Command.Item
                    onSelect={() => navigate('/messages')}
                    value={`${t.sidebar.messages} chat messages`}
                    className="data-[selected=true]:bg-accent data-[selected=true]:text-accent-foreground flex cursor-pointer items-center justify-between gap-2.5 rounded-md px-2.5 py-2 text-sm select-none"
                  >
                    <span className="flex items-center gap-2.5">
                      <MessageCircle className="text-muted-foreground size-4" />
                      <span>{t.sidebar.messages}</span>
                    </span>
                    {unreadConversationCount > 0 && (
                      <span className="bg-destructive text-destructive-foreground rounded-full px-1.5 py-0.5 text-[10px] font-medium tabular-nums">
                        {unreadConversationCount > 99 ? '99+' : unreadConversationCount}
                      </span>
                    )}
                  </Command.Item>
                )}
                {canReadNotifications && (
                  <Command.Item
                    onSelect={() => navigate('/notifications')}
                    value={`${t.sidebar.notifications} notifications inbox`}
                    className="data-[selected=true]:bg-accent data-[selected=true]:text-accent-foreground flex cursor-pointer items-center justify-between gap-2.5 rounded-md px-2.5 py-2 text-sm select-none"
                  >
                    <span className="flex items-center gap-2.5">
                      <Bell className="text-muted-foreground size-4" />
                      <span>{t.sidebar.notifications}</span>
                    </span>
                    {notificationUnreadCount > 0 && (
                      <span className="bg-destructive text-destructive-foreground rounded-full px-1.5 py-0.5 text-[10px] font-medium tabular-nums">
                        {notificationUnreadCount > 99 ? '99+' : notificationUnreadCount}
                      </span>
                    )}
                  </Command.Item>
                )}
                {canReadRoles && (
                  <Command.Item
                    onSelect={() => navigate('/access-control')}
                    value={`${t.sidebar.accessControl} roles permissions users rbac`}
                    className="data-[selected=true]:bg-accent data-[selected=true]:text-accent-foreground flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-sm select-none"
                  >
                    <ShieldCheck className="text-muted-foreground size-4" />
                    <span>{t.sidebar.accessControl}</span>
                  </Command.Item>
                )}
                <Command.Item
                  onSelect={() => navigate('/sessions')}
                  value={`${t.home.sessions} sessions devices`}
                  className="data-[selected=true]:bg-accent data-[selected=true]:text-accent-foreground flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-sm select-none"
                >
                  <Monitor className="text-muted-foreground size-4" />
                  <span>{t.home.sessions}</span>
                </Command.Item>
                <Command.Item
                  onSelect={() => navigate(profileHref)}
                  value={`${t.home.profile} profile account`}
                  className="data-[selected=true]:bg-accent data-[selected=true]:text-accent-foreground flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-sm select-none"
                >
                  <User className="text-muted-foreground size-4" />
                  <span>{t.home.profile}</span>
                </Command.Item>
              </Command.Group>

              <Command.Separator className="bg-border my-1 h-px" />

              <Command.Group
                heading={t.shell.actionsGroup}
                className="[&_[cmdk-group-heading]]:text-muted-foreground [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-medium"
              >
                <Command.Item
                  value={`${t.shell.toggleTheme} theme dark light`}
                  onSelect={() => {
                    handleToggleTheme();
                    setCommandOpen(false);
                  }}
                  className="data-[selected=true]:bg-accent data-[selected=true]:text-accent-foreground flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-sm select-none"
                >
                  {isDark ? (
                    <Sun className="text-muted-foreground size-4" />
                  ) : (
                    <Moon className="text-muted-foreground size-4" />
                  )}
                  <span>{isDark ? t.shell.switchToLight : t.shell.switchToDark}</span>
                </Command.Item>
              </Command.Group>
            </Command.List>
          </Command>
        </DialogContent>
      </Dialog>
    </>
  );
}
