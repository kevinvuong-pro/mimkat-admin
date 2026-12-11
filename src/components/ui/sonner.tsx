'use client';

import {
  InfoIcon,
  Loader2Icon,
  OctagonXIcon,
  CircleCheckIcon,
  TriangleAlertIcon,
} from 'lucide-react';
import { Toaster as Sonner, type ToasterProps } from 'sonner';

import { usePreferencesStore } from '@/stores/preferences/preferences-provider';

const Toaster = ({ ...props }: ToasterProps) => {
  const resolvedThemeMode = usePreferencesStore((s) => s.resolvedThemeMode);

  const theme: ToasterProps['theme'] = resolvedThemeMode ?? 'system';

  return (
    <Sonner
      richColors
      theme={theme}
      className="toaster group"
      style={
        {
          '--normal-bg': 'var(--popover)',
          '--border-radius': 'var(--radius)',
          '--normal-border': 'var(--border)',
          '--normal-text': 'var(--popover-foreground)',
        } as React.CSSProperties
      }
      icons={{
        info: <InfoIcon className="size-4" />,
        error: <OctagonXIcon className="size-4" />,
        success: <CircleCheckIcon className="size-4" />,
        warning: <TriangleAlertIcon className="size-4" />,
        loading: <Loader2Icon className="size-4 animate-spin" />,
      }}
      {...props}
    />
  );
};

export { Toaster };
