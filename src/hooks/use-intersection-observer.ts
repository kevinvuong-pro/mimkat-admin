'use client';

import { useEffect, type RefObject } from 'react';

interface UseIntersectionObserverOptions {
  enabled: boolean;
  onIntersect: () => void;
  rootMargin?: string;
  rootRef?: RefObject<Element | null>;
}

export function useIntersectionObserver(
  targetRef: RefObject<Element | null>,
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
