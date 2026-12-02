'use client';

import { toast } from 'sonner';
import { useRef, useEffect } from 'react';

import { collectSessionLocationAfterLogin } from '@/lib/sessions/session-location';

export function SessionLocationCapture() {
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    void collectSessionLocationAfterLogin().catch((error: unknown) => {
      console.error('Unable to save session location', error);
      toast.error(error instanceof Error ? error.message : 'Failed to save session location');
    });
  }, []);

  return null;
}
