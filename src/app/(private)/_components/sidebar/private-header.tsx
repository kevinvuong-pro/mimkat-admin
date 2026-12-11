'use client';

import Link from 'next/link';
import { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { Monitor, LayoutDashboard } from 'lucide-react';

import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { LayoutControls } from './layout-controls';
import { isStandalone } from '@/lib/pwa/pwa-install';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { MobileProfileLink } from '@/components/profile/mobile-profile-link';
import { usePreferencesStore } from '@/stores/preferences/preferences-provider';

const SCROLLABLE_THRESHOLD_PX = 4;
const SCROLL_DELTA_THRESHOLD_PX = 4;
const HEADER_HIDE_OFFSET_PX = 48;

export function PrivateHeader() {
  const pathname = usePathname();

  const navbarStyle = usePreferencesStore((s) => s.navbarStyle);

  const [isHidden, setIsHidden] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsHidden(false);

    if (navbarStyle !== 'sticky' || !isStandalone()) {
      return;
    }

    const canPageScroll = () => {
      const doc = document.documentElement;
      return doc.scrollHeight - doc.clientHeight > SCROLLABLE_THRESHOLD_PX;
    };

    let scrollable = canPageScroll();
    let lastScrollY = Math.max(window.scrollY, 0);

    const syncScrollable = () => {
      scrollable = canPageScroll();
      if (!scrollable) {
        setIsHidden(false);
        lastScrollY = 0;
      }
    };

    const handleScroll = () => {
      if (!scrollable) {
        setIsHidden(false);
        return;
      }

      const currentY = Math.max(window.scrollY, 0);
      const maxScrollY = Math.max(
        document.documentElement.scrollHeight - document.documentElement.clientHeight,
        0,
      );

      // Ignore bottom rubber-band bounce so the header does not flicker.
      if (maxScrollY > 0 && currentY >= maxScrollY) {
        lastScrollY = currentY;
        return;
      }

      if (currentY <= 8) {
        setIsHidden(false);
        lastScrollY = currentY;
        return;
      }

      const delta = currentY - lastScrollY;
      if (Math.abs(delta) < SCROLL_DELTA_THRESHOLD_PX) return;

      if (delta > 0 && currentY > HEADER_HIDE_OFFSET_PX) {
        setIsHidden(true);
      } else if (delta < 0) {
        setIsHidden(false);
      }

      lastScrollY = currentY;
    };

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncScrollable) : null;
    resizeObserver?.observe(document.body);

    window.addEventListener('resize', syncScrollable, { passive: true });
    window.addEventListener('scroll', handleScroll, { passive: true });

    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener('resize', syncScrollable);
      window.removeEventListener('scroll', handleScroll);
    };
  }, [navbarStyle, pathname]);

  return (
    <header
      className={cn(
        'flex h-12 shrink-0 items-center gap-2 border-b transition-[width,height,transform] duration-200 ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12',
        // Handle sticky navbar style with conditional classes so blur, background, z-index, and rounded corners remain consistent across all SidebarVariant layouts.
        '[html[data-navbar-style=sticky]_&]:bg-background/50 [html[data-navbar-style=sticky]_&]:sticky [html[data-navbar-style=sticky]_&]:top-0 [html[data-navbar-style=sticky]_&]:z-50 [html[data-navbar-style=sticky]_&]:overflow-hidden [html[data-navbar-style=sticky]_&]:rounded-t-[inherit] [html[data-navbar-style=sticky]_&]:backdrop-blur-md',
        isHidden && '-translate-y-full',
      )}
    >
      <div className="relative flex w-full items-center justify-between px-3 sm:px-4 lg:px-6">
        <div className="flex items-center gap-1 lg:gap-2">
          <SidebarTrigger className="-ml-1" />
        </div>
        <div className="flex flex-1 items-center justify-evenly md:hidden">
          <Button asChild size="icon-sm" variant="ghost">
            <Link href="/home" prefetch={false} aria-label="Home">
              <LayoutDashboard />
            </Link>
          </Button>
          <Button asChild size="icon-sm" variant="ghost">
            <Link href="/sessions" prefetch={false} aria-label="Sessions">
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
