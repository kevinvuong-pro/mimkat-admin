'use client';

import { useState, useEffect, useCallback } from 'react';

const FOCUS_TOP_MARGIN_PX = 8;
const KEYBOARD_CLEARANCE_PX = 0;
const KEYBOARD_MIN_HEIGHT_PX = 100;
const IOS_FALLBACK_KEYBOARD_RATIO = 0.42;

function isTextInputElement(el: null | Element): el is HTMLElement {
  if (!(el instanceof HTMLElement)) return false;
  if (el.isContentEditable) return true;
  return el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT';
}

function isIOSDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  if (/iPad|iPhone|iPod/i.test(ua)) return true;
  return (
    /Macintosh/i.test(ua) &&
    Number((navigator as Navigator & { maxTouchPoints?: number }).maxTouchPoints) > 1
  );
}

/**
 * Adds a bottom spacer inside a scrollable container (e.g. a fixed Sheet body on iOS & Android)
 * while the virtual keyboard is open so inputs near the bottom can scroll above the keyboard,
 * and smoothly collapses the spacer when the keyboard closes.
 */
export function useKeyboardScrollPadding(enabled: boolean) {
  const [spacerHeight, setSpacerHeight] = useState(0);
  const [scrollContainer, setScrollContainer] = useState<null | HTMLDivElement>(null);

  const scrollActiveElementIntoView = useCallback(
    (fallbackKeyboardHeight = 0) => {
      if (!scrollContainer) return;

      const activeEl = document.activeElement;
      if (!isTextInputElement(activeEl) || !scrollContainer.contains(activeEl)) return;

      const layoutHeight = Math.max(window.innerHeight, document.documentElement.clientHeight);
      const vv = window.visualViewport;
      const keyboardHeight = vv ? layoutHeight - vv.height : 0;
      const effectiveVisibleBottom =
        keyboardHeight >= KEYBOARD_MIN_HEIGHT_PX && vv
          ? vv.offsetTop + vv.height
          : fallbackKeyboardHeight > 0
            ? layoutHeight - fallbackKeyboardHeight
            : layoutHeight;

      if (effectiveVisibleBottom >= layoutHeight - KEYBOARD_MIN_HEIGHT_PX) return;

      const containerRect = scrollContainer.getBoundingClientRect();
      const elRect = activeEl.getBoundingClientRect();
      const neededBottom = Math.min(effectiveVisibleBottom, containerRect.bottom) - 16;

      if (elRect.bottom <= neededBottom) return;

      const desiredDelta = elRect.bottom - neededBottom;
      const maxDelta = Math.max(0, elRect.top - containerRect.top - FOCUS_TOP_MARGIN_PX);
      const safeDelta = Math.min(desiredDelta, maxDelta);

      if (safeDelta > 0) {
        scrollContainer.scrollBy({ top: safeDelta, behavior: 'instant' });
      }
    },
    [scrollContainer],
  );

  useEffect(() => {
    if (!enabled || !scrollContainer) {
      const resetId = requestAnimationFrame(() => setSpacerHeight(0));
      return () => cancelAnimationFrame(resetId);
    }

    const vv = window.visualViewport;
    if (!vv) return;

    const timers: number[] = [];
    let focusOutTimer: number | undefined;
    const iosDevice = isIOSDevice();

    const clearScheduledTimers = () => {
      while (timers.length > 0) {
        const id = timers.pop();
        if (id !== undefined) window.clearTimeout(id);
      }
    };

    const getKeyboardMetrics = () => {
      const layoutHeight = Math.max(window.innerHeight, document.documentElement.clientHeight);
      const vvKeyboardHeight = vv ? layoutHeight - vv.height : 0;
      return { layoutHeight, vvKeyboardHeight };
    };

    const syncSpacer = (allowIosFallback = false) => {
      const { layoutHeight, vvKeyboardHeight } = getKeyboardMetrics();
      const hasFocusedInput = isTextInputElement(document.activeElement)
        ? scrollContainer.contains(document.activeElement)
        : false;

      let effectiveKeyboardBottom = layoutHeight;
      if (vvKeyboardHeight >= KEYBOARD_MIN_HEIGHT_PX && vv) {
        effectiveKeyboardBottom = vv.offsetTop + vv.height;
      } else if (iosDevice && allowIosFallback && hasFocusedInput) {
        effectiveKeyboardBottom = Math.round(layoutHeight * (1 - IOS_FALLBACK_KEYBOARD_RATIO));
      } else {
        setSpacerHeight(0);
        return;
      }

      const containerRect = scrollContainer.getBoundingClientRect();
      const occluded = Math.max(0, containerRect.bottom - effectiveKeyboardBottom);
      const nextHeight = occluded > 0 ? Math.round(occluded + KEYBOARD_CLEARANCE_PX) : 0;
      setSpacerHeight(nextHeight);
    };

    const handleFocusIn = () => {
      if (focusOutTimer !== undefined) {
        window.clearTimeout(focusOutTimer);
        focusOutTimer = undefined;
      }
      clearScheduledTimers();

      // Mobile browsers often animate the keyboard and update visualViewport asynchronously after focusin.
      syncSpacer(false);
      timers.push(window.setTimeout(() => syncSpacer(false), 80));
      timers.push(window.setTimeout(() => syncSpacer(false), 200));
      if (iosDevice) {
        timers.push(window.setTimeout(() => syncSpacer(true), 350));
      }
    };

    const handleFocusOut = () => {
      clearScheduledTimers();
      if (focusOutTimer !== undefined) window.clearTimeout(focusOutTimer);
      focusOutTimer = window.setTimeout(() => {
        focusOutTimer = undefined;
        const { vvKeyboardHeight } = getKeyboardMetrics();
        const stillFocusedInside =
          isTextInputElement(document.activeElement) &&
          scrollContainer.contains(document.activeElement);
        if (!stillFocusedInside && vvKeyboardHeight < KEYBOARD_MIN_HEIGHT_PX) {
          setSpacerHeight(0);
        }
      }, 150);
    };

    const handleViewportChange = () => syncSpacer(false);

    vv?.addEventListener('resize', handleViewportChange);
    vv?.addEventListener('scroll', handleViewportChange);
    scrollContainer.addEventListener('focusin', handleFocusIn);
    scrollContainer.addEventListener('focusout', handleFocusOut);

    return () => {
      clearScheduledTimers();
      if (focusOutTimer !== undefined) window.clearTimeout(focusOutTimer);
      vv?.removeEventListener('resize', handleViewportChange);
      vv?.removeEventListener('scroll', handleViewportChange);
      scrollContainer.removeEventListener('focusin', handleFocusIn);
      scrollContainer.removeEventListener('focusout', handleFocusOut);
    };
  }, [enabled, scrollContainer]);

  const activeSpacerHeight = enabled ? spacerHeight : 0;

  useEffect(() => {
    if (activeSpacerHeight <= 0) return;
    const layoutHeight = Math.max(window.innerHeight, document.documentElement.clientHeight);
    const fallbackHeight = isIOSDevice()
      ? Math.round(layoutHeight * IOS_FALLBACK_KEYBOARD_RATIO)
      : 0;

    const rafId = requestAnimationFrame(() => scrollActiveElementIntoView(fallbackHeight));
    const settleTimer = window.setTimeout(() => scrollActiveElementIntoView(fallbackHeight), 150);
    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(settleTimer);
    };
  }, [activeSpacerHeight, scrollActiveElementIntoView]);

  return {
    spacerHeight: activeSpacerHeight,
    scrollContainerRef: setScrollContainer,
    spacerClassName:
      activeSpacerHeight === 0 ? 'shrink-0 transition-[height] duration-250 ease-out' : 'shrink-0',
  };
}
