import * as React from 'react';

import { cn } from '@/lib/utils';
import { Card, CardContent } from '@/components/ui/card';

interface ErpStatCardProps {
  hint?: string;
  label: string;
  icon: React.ReactNode;
  value: number | string;
  tone?: 'danger' | 'default' | 'success' | 'warning';
}

const toneClasses: Record<NonNullable<ErpStatCardProps['tone']>, string> = {
  default: 'bg-primary/10 text-primary ring-primary/15',
  danger: 'bg-destructive/10 text-destructive ring-destructive/20',
  warning: 'bg-amber-500/10 text-amber-600 ring-amber-500/20 dark:text-amber-400',
  success: 'bg-emerald-500/10 text-emerald-600 ring-emerald-500/20 dark:text-emerald-400',
};

export function ErpStatCard({ hint, icon, label, value, tone = 'default' }: ErpStatCardProps) {
  return (
    <Card className="py-0">
      <CardContent className="flex items-start justify-between gap-3 p-4 sm:p-5">
        <div className="min-w-0 space-y-1">
          <p className="text-muted-foreground truncate text-xs font-medium">{label}</p>
          <p className="text-foreground text-xl font-semibold tracking-tight tabular-nums sm:text-2xl">
            {value}
          </p>
          {hint && <p className="text-muted-foreground truncate text-xs">{hint}</p>}
        </div>
        <div
          className={cn(
            'flex size-9 shrink-0 items-center justify-center rounded-lg ring-1',
            toneClasses[tone],
          )}
        >
          {icon}
        </div>
      </CardContent>
    </Card>
  );
}
