'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { User, Monitor, LayoutDashboard } from 'lucide-react';

import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/providers/i18n-provider';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';

export function MobileProfileLink() {
  const { t } = useI18n();

  const pathname = usePathname();

  const currentUser = useCurrentUserStore((s) => s.currentUser);

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  const profileIdentifier = currentUser?.username || currentUser?.id;
  const isProfileActive =
    Boolean(currentUser) &&
    ((Boolean(currentUser?.username) && pathname === `/${currentUser?.username}`) ||
      pathname === `/${currentUser?.id}`);

  return (
    <>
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
      {profileIdentifier && (
        <Button
          asChild
          size="icon-sm"
          variant="ghost"
          className={cn(isProfileActive && 'bg-accent text-foreground')}
        >
          <Link prefetch={false} aria-label={t.home.profile} href={`/${profileIdentifier}`}>
            <User />
          </Link>
        </Button>
      )}
    </>
  );
}
