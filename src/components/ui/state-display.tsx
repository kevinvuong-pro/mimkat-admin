import * as React from 'react';
import { RefreshCw, AlertCircle } from 'lucide-react';

import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

interface EmptyStateProps {
  title: string;
  className?: string;
  description?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
}

export function EmptyState({ icon, title, action, className, description }: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-2.5 px-4 py-12 text-center',
        className,
      )}
    >
      {icon && (
        <div className="bg-muted/70 text-muted-foreground ring-border/60 flex size-11 items-center justify-center rounded-full ring-1">
          {icon}
        </div>
      )}
      <div className="max-w-sm space-y-1">
        <p className="text-foreground text-sm font-medium">{title}</p>
        {description && <p className="text-muted-foreground text-xs">{description}</p>}
      </div>
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}

interface ErrorStateProps {
  title: string;
  className?: string;
  retryLabel?: string;
  description?: string;
  onRetry?: () => void;
}

export function ErrorState({
  title,
  onRetry,
  className,
  retryLabel,
  description,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        'border-destructive/20 bg-destructive/5 flex flex-col items-center justify-center gap-3 rounded-xl border px-4 py-10 text-center',
        className,
      )}
    >
      <div className="bg-destructive/10 text-destructive ring-destructive/20 flex size-11 items-center justify-center rounded-full ring-1">
        <AlertCircle className="size-5" />
      </div>
      <div className="max-w-md space-y-1">
        <p className="text-foreground text-sm font-medium">{title}</p>
        {description && <p className="text-muted-foreground text-xs">{description}</p>}
      </div>
      {onRetry && retryLabel && (
        <Button size="sm" type="button" onClick={onRetry} variant="outline">
          <RefreshCw className="size-3.5" />
          {retryLabel}
        </Button>
      )}
    </div>
  );
}
