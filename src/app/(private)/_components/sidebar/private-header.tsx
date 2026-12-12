'use client';

import { cn } from '@/lib/utils';
import { LayoutControls } from './layout-controls';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { MobileProfileLink } from '@/components/profile/mobile-profile-link';

export function PrivateHeader() {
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
          <MobileProfileLink />
        </div>
        <div className="flex items-center gap-2">
          <LayoutControls />
        </div>
      </div>
    </header>
  );
}
