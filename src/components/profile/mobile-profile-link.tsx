'use client';

import Link from 'next/link';
import { User } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { useI18n } from '@/providers/i18n-provider';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';

export function MobileProfileLink() {
  const { t } = useI18n();

  const currentUser = useCurrentUserStore((s) => s.currentUser);

  const profileIdentifier = currentUser?.username || currentUser?.id;
  if (!profileIdentifier) return null;

  return (
    <Button asChild size="icon-sm" variant="ghost">
      <Link prefetch={false} aria-label={t.home.profile} href={`/${profileIdentifier}`}>
        <User />
      </Link>
    </Button>
  );
}
