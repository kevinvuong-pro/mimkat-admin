import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';

interface UnreadBadgeProps {
  count: number;
  className?: string;
}

export function UnreadBadge({ count, className }: UnreadBadgeProps) {
  if (count <= 0) return null;

  return (
    <Badge
      variant="destructive"
      className={cn(
        'h-5 min-w-5 shrink-0 justify-center px-1.5 text-[11px] font-semibold tabular-nums',
        className,
      )}
    >
      {count > 99 ? '99+' : count}
    </Badge>
  );
}
