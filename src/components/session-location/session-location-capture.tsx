'use client';

import { useRef, useEffect } from 'react';

import { collectSessionLocationAfterLogin } from '@/lib/sessions/session-location';

export function SessionLocationCapture() {
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    void collectSessionLocationAfterLogin().catch((error: unknown) => {
      console.warn('Unable to save session location', error);
    });
  }, []);

  return null;
}
