'use client';

import Link from 'next/link';
import * as React from 'react';
import { Loader2 } from 'lucide-react';

import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Card, CardContent } from '@/components/ui/card';

export type ErpTone = 'info' | 'muted' | 'danger' | 'primary' | 'success' | 'warning';

const TONE_ICON_STYLES: Record<ErpTone, string> = {
  primary: 'bg-primary/10 text-primary ring-primary/15',
  muted: 'bg-muted text-muted-foreground ring-border/60',
  danger: 'bg-destructive/10 text-destructive ring-destructive/20',
  info: 'bg-info/12 text-sky-700 ring-info/25 dark:text-info dark:bg-info/15',
  warning: 'bg-warning/15 text-amber-700 ring-warning/30 dark:text-warning dark:bg-warning/15',
  success: 'bg-success/12 text-emerald-700 ring-success/25 dark:text-success dark:bg-success/15',
};

const TONE_VALUE_STYLES: Record<ErpTone, string> = {
  danger: 'text-destructive',
  primary: 'text-foreground',
  muted: 'text-muted-foreground',
  info: 'text-sky-700 dark:text-info',
  warning: 'text-amber-700 dark:text-warning',
  success: 'text-emerald-700 dark:text-success',
};

interface ErpStatCardProps {
  sub?: string;
  href?: string;
  label: string;
  tone?: ErpTone;
  className?: string;
  icon: React.ReactNode;
  value: number | string;
}

export function ErpStatCard({
  sub,
  href,
  icon,
  label,
  value,
  className,
  tone = 'primary',
}: ErpStatCardProps) {
  const inner = (
    <Card
      className={cn(
        'gap-0 py-0 transition-all',
        href &&
          'hover:border-primary/35 hover:bg-surface-elevated cursor-pointer hover:-translate-y-0.5 hover:shadow-sm',
        className,
      )}
    >
      <CardContent className="flex items-start justify-between gap-3 p-4">
        <div className="min-w-0 flex-1">
          <p className="text-muted-foreground truncate text-xs font-medium">{label}</p>
          <p
            className={cn(
              'mt-1.5 text-xl font-bold tracking-tight tabular-nums sm:text-2xl',
              TONE_VALUE_STYLES[tone],
            )}
          >
            {value}
          </p>
          {sub && <p className="text-muted-foreground mt-1 truncate text-xs">{sub}</p>}
        </div>
        <div
          className={cn(
            'flex size-9 shrink-0 items-center justify-center rounded-lg ring-1',
            TONE_ICON_STYLES[tone],
          )}
        >
          {icon}
        </div>
      </CardContent>
    </Card>
  );

  if (href) {
    return (
      <Link href={href} className="block focus-visible:outline-none">
        {inner}
      </Link>
    );
  }
  return inner;
}

export function ErpStatGridSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div
      className={cn('grid gap-3 sm:grid-cols-2', count === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-4')}
    >
      {Array.from({ length: count }).map((_, idx) => (
        <Skeleton key={idx} className="h-[92px] w-full rounded-xl" />
      ))}
    </div>
  );
}

type BadgeVariant =
  | 'info'
  | 'default'
  | 'outline'
  | 'success'
  | 'warning'
  | 'secondary'
  | 'destructive';

const DOT_STYLES: Record<BadgeVariant, string> = {
  info: 'bg-sky-500',
  warning: 'bg-amber-500',
  success: 'bg-emerald-500',
  outline: 'bg-muted-foreground',
  default: 'bg-primary-foreground',
  secondary: 'bg-muted-foreground/70',
  destructive: 'bg-destructive-foreground',
};

const SOFT_DESTRUCTIVE =
  'border-destructive/25 bg-destructive/10 text-destructive dark:bg-destructive/15';

interface ErpStatusBadgeProps {
  dot?: boolean;
  label: string;
  className?: string;
  softDanger?: boolean;
  variant?: BadgeVariant;
}

export function ErpStatusBadge({
  label,
  className,
  dot = true,
  softDanger = false,
  variant = 'outline',
}: ErpStatusBadgeProps) {
  return (
    <Badge
      variant={softDanger ? 'outline' : variant}
      className={cn('gap-1.5 px-2.5 py-0.5', softDanger && SOFT_DESTRUCTIVE, className)}
    >
      {dot && (
        <span
          aria-hidden="true"
          className={cn(
            'size-1.5 shrink-0 rounded-full',
            softDanger ? 'bg-destructive' : DOT_STYLES[variant],
          )}
        />
      )}
      {label}
    </Badge>
  );
}

export function ErpTableSkeleton({ cols = 6, rows = 6 }: { cols?: number; rows?: number }) {
  return (
    <div className="divide-y">
      <div className="bg-muted/40 flex items-center gap-4 px-4 py-3">
        {Array.from({ length: cols }).map((_, idx) => (
          <Skeleton key={idx} className="h-3.5 flex-1 rounded" />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, rIdx) => (
        <div key={rIdx} className="flex items-center gap-4 px-4 py-3.5">
          {Array.from({ length: cols }).map((_, cIdx) => (
            <Skeleton
              key={cIdx}
              className={cn('h-4 flex-1 rounded', cIdx === 0 && 'max-w-[100px]')}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

interface ErpFilterOption {
  label: string;
  value: string;
  count?: number;
}

interface ErpFilterPillsProps {
  value: string;
  className?: string;
  options: ErpFilterOption[];
  onChange: (value: string) => void;
}

export function ErpFilterPills({ value, options, onChange, className }: ErpFilterPillsProps) {
  return (
    <div className={cn('flex max-w-full flex-wrap items-center gap-1.5', className)}>
      {options.map((opt) => {
        const active = value === opt.value;
        return (
          <button
            type="button"
            key={opt.value}
            onClick={() => onChange(opt.value)}
            className={cn(
              'inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors',
              active
                ? 'border-primary/30 bg-primary/10 text-primary'
                : 'border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground',
            )}
          >
            <span>{opt.label}</span>
            {typeof opt.count === 'number' && (
              <span
                className={cn(
                  'rounded-full px-1.5 py-0 text-[10px] font-semibold tabular-nums',
                  active ? 'bg-primary/15 text-primary' : 'bg-muted text-muted-foreground',
                )}
              >
                {opt.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

interface ErpToolbarProps {
  count?: number;
  className?: string;
  countLabel?: string;
  right?: React.ReactNode;
  children?: React.ReactNode;
}

export function ErpToolbar({ count, right, children, className, countLabel }: ErpToolbarProps) {
  return (
    <div
      className={cn(
        'flex flex-col gap-3 border-b px-4 py-3 sm:flex-row sm:items-center sm:justify-between',
        className,
      )}
    >
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">{children}</div>
      <div className="flex shrink-0 items-center gap-2">
        {typeof count === 'number' && (
          <span className="text-muted-foreground text-xs font-medium tabular-nums">
            {count} {countLabel ?? 'bản ghi'}
          </span>
        )}
        {right}
      </div>
    </div>
  );
}

interface ErpProgressBarProps {
  max: number;
  value: number;
  className?: string;
  tone?: 'info' | 'danger' | 'primary' | 'success' | 'warning';
}

const PROGRESS_STYLES = {
  info: 'bg-sky-500',
  primary: 'bg-primary',
  warning: 'bg-amber-500',
  danger: 'bg-destructive',
  success: 'bg-emerald-500',
};

export function ErpProgressBar({ max, value, className, tone = 'primary' }: ErpProgressBarProps) {
  const pct = max > 0 ? Math.min(100, Math.max(0, Math.round((value / max) * 100))) : 0;
  return (
    <div className={cn('bg-muted h-1.5 w-full overflow-hidden rounded-full', className)}>
      <div
        style={{ width: `${pct}%` }}
        className={cn('h-full rounded-full transition-all duration-300', PROGRESS_STYLES[tone])}
      />
    </div>
  );
}

export function ErpInitialsAvatar({ name, className }: { name: string; className?: string }) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <div
      aria-hidden="true"
      className={cn(
        'bg-primary/10 text-primary ring-primary/15 flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold ring-1',
        className,
      )}
    >
      {initials || '?'}
    </div>
  );
}

export function ErpSubmitSpinner() {
  return <Loader2 className="size-4 animate-spin" />;
}
