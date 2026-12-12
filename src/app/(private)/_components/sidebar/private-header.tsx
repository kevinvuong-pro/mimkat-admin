'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Monitor, LayoutDashboard } from 'lucide-react';

import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { LayoutControls } from './layout-controls';
import { useI18n } from '@/providers/i18n-provider';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { MobileProfileLink } from '@/components/profile/mobile-profile-link';

export function PrivateHeader() {
  const { t } = useI18n();

  const pathname = usePathname();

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
