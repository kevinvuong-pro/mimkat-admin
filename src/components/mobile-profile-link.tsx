'use client';

import Link from 'next/link';
import { User } from 'lucide-react';

import { useI18n } from '@/context/i18n';
import { Button } from '@/components/ui/button';
import { useCurrentUserStore } from '@/stores/current-user/current-user-provider';

export function MobileProfileLink() {
  const { t } = useI18n();
  const currentUser = useCurrentUserStore((s) => s.currentUser);

  return (
    <Button asChild size="icon-sm" variant="ghost">
      <Link
        prefetch={false}
        aria-label={t.home.profile}
        href={`/${currentUser?.username || currentUser?.id}`}
      >
        <User />
      </Link>
    </Button>
  );
}
