'use client';

import * as React from 'react';
import { X, Search } from 'lucide-react';

import { cn } from '@/lib/utils';
import { Input } from '@/components/ui/input';

interface SearchInputProps extends Omit<
  React.ComponentProps<typeof Input>,
  'value' | 'onChange' | 'onSubmit'
> {
  value: string;
  clearLabel: string;
  onClear: () => void;
  showClear?: boolean;
  onSubmit?: () => void;
  containerClassName?: string;
  onChange: (value: string) => void;
}

export function SearchInput({
  value,
  onClear,
  onChange,
  onSubmit,
  className,
  showClear,
  clearLabel,
  enterKeyHint,
  containerClassName,
  ...props
}: SearchInputProps) {
  const content = (
    <>
      <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
      <Input
        {...props}
        value={value}
        className={cn('h-9 pr-8 pl-8 text-sm', className)}
        onChange={(event) => onChange(event.target.value)}
        enterKeyHint={enterKeyHint ?? (onSubmit ? 'search' : undefined)}
      />
      {(showClear ?? Boolean(value)) && (
        <button
          type="button"
          onClick={onClear}
          aria-label={clearLabel}
          className="text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring absolute top-1/2 right-1.5 inline-flex size-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-sm transition-colors focus-visible:ring-2 focus-visible:outline-none"
        >
          <X className="size-3.5" />
        </button>
      )}
    </>
  );

  if (onSubmit) {
    return (
      <form
        className={cn('relative', containerClassName)}
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
      >
        {content}
      </form>
    );
  }

  return <div className={cn('relative', containerClassName)}>{content}</div>;
}
