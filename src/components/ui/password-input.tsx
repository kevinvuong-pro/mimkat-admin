'use client';

import * as React from 'react';
import { Eye, Circle, EyeOff, CheckCircle2 } from 'lucide-react';

import { cn } from '@/lib/utils';
import {
  getPasswordRequirementChecks,
  type PasswordRequirementLabels,
} from '@/lib/validation/password';
import { Input } from '@/components/ui/input';

interface PasswordInputProps extends Omit<React.ComponentProps<typeof Input>, 'type'> {
  visible?: boolean;
  toggleLabel: string;
  onVisibleChange?: (visible: boolean) => void;
}

export function PasswordInput({
  visible,
  className,
  toggleLabel,
  onVisibleChange,
  ...props
}: PasswordInputProps) {
  const [internalVisible, setInternalVisible] = React.useState(false);

  const isVisible = visible ?? internalVisible;
  const handleToggle = () => {
    const next = !isVisible;
    if (onVisibleChange) onVisibleChange(next);
    else setInternalVisible(next);
  };

  return (
    <div className="relative">
      <Input {...props} className={cn('pr-10', className)} type={isVisible ? 'text' : 'password'} />
      <button
        type="button"
        onClick={handleToggle}
        aria-label={toggleLabel}
        aria-pressed={isVisible}
        className="text-muted-foreground hover:text-foreground focus-visible:ring-ring absolute top-1/2 right-1.5 inline-flex size-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md transition-colors focus-visible:ring-2 focus-visible:outline-none"
      >
        {isVisible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
}

interface PasswordRequirementsProps {
  password: string;
  className?: string;
  labels: PasswordRequirementLabels;
}

export function PasswordRequirements({ labels, password, className }: PasswordRequirementsProps) {
  const checks = getPasswordRequirementChecks(password, labels);

  return (
    <ul className={cn('mt-1.5 grid grid-cols-1 gap-x-3 gap-y-1 text-xs sm:grid-cols-2', className)}>
      {checks.map(({ met, label }) => (
        <li
          key={label}
          className={cn(
            'flex items-center gap-1.5 transition-colors',
            met ? 'dark:text-success text-emerald-700' : 'text-muted-foreground',
          )}
        >
          {met ? (
            <CheckCircle2 className="size-3.5 shrink-0" />
          ) : (
            <Circle className="size-3.5 shrink-0 opacity-50" />
          )}
          <span>{label}</span>
        </li>
      ))}
    </ul>
  );
}
