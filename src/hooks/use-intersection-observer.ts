'use client';

import { useEffect, type RefObject } from 'react';

interface UseIntersectionObserverOptions {
  enabled: boolean;
  rootMargin?: string;
  onIntersect: () => void;
  rootRef?: RefObject<null | Element>;
}

export function useIntersectionObserver(
  targetRef: RefObject<null | Element>,
  { enabled, rootRef, onIntersect, rootMargin = '120px' }: UseIntersectionObserverOptions,
) {
  useEffect(() => {
    const node = targetRef.current;
    if (!enabled || !node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          onIntersect();
        }
      },
      {
        rootMargin,
        root: rootRef?.current ?? null,
      },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [enabled, onIntersect, rootMargin, rootRef, targetRef]);
}
