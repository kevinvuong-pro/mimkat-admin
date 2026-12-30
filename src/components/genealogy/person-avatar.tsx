'use client';

import type { Gender } from '@/types/genealogy';
import { cn, getUserInitials } from '@/lib/utils';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';

interface PersonAvatarProps {
  name: string;
  gender: Gender;
  className?: string;
  isDeceased?: boolean;
  avatar?: null | string;
  size?: 'lg' | 'md' | 'sm';
}

export function PersonAvatar({
  name,
  avatar,
  gender,
  className,
  size = 'md',
  isDeceased = false,
}: PersonAvatarProps) {
  const sizeClass =
    size === 'sm' ? 'size-8 text-xs' : size === 'lg' ? 'size-14 text-lg' : 'size-10 text-sm';

  const toneClass = isDeceased
    ? 'bg-muted text-muted-foreground ring-border'
    : gender === 'MALE'
      ? 'bg-sky-500/12 text-sky-800 ring-sky-500/25 dark:bg-sky-400/15 dark:text-sky-200 dark:ring-sky-400/30'
      : gender === 'FEMALE'
        ? 'bg-rose-500/12 text-rose-800 ring-rose-500/25 dark:bg-rose-400/15 dark:text-rose-200 dark:ring-rose-400/30'
        : 'bg-primary/10 text-primary ring-primary/20';

  return (
    <Avatar
      aria-hidden="true"
      className={cn(
        'font-semibold tracking-tight ring-1 select-none',
        sizeClass,
        toneClass,
        className,
      )}
    >
      {avatar ? (
        <AvatarImage alt="" src={avatar} className={cn(isDeceased && 'grayscale')} />
      ) : null}
      <AvatarFallback className={cn('bg-transparent font-semibold', toneClass)}>
        {getUserInitials(name)}
      </AvatarFallback>
    </Avatar>
  );
}

export function GenealogyMonogram({
  name,
  avatar,
  className,
}: {
  name: string;
  className?: string;
  avatar?: null | string;
}) {
  const cleaned = name
    .replace(/^gia phả\s+/i, '')
    .replace(/^dòng họ\s+/i, '')
    .replace(/^họ\s+/i, '')
    .trim();
  const initials = getUserInitials(cleaned || name);

  return (
    <Avatar
      aria-hidden="true"
      className={cn(
        'from-primary/90 to-primary/65 text-primary-foreground size-11 rounded-xl bg-gradient-to-br text-sm font-semibold tracking-tight shadow-xs',
        className,
      )}
    >
      {avatar ? <AvatarImage alt="" src={avatar} className="rounded-xl" /> : null}
      <AvatarFallback className="rounded-xl bg-transparent font-semibold text-inherit">
        {initials}
      </AvatarFallback>
    </Avatar>
  );
}
