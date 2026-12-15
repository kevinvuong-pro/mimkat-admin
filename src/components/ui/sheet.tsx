'use client';

import * as React from 'react';
import { XIcon } from 'lucide-react';
import { Dialog as SheetPrimitive } from 'radix-ui';

import { cn } from '@/lib/utils';

function Sheet({ ...props }: React.ComponentProps<typeof SheetPrimitive.Root>) {
  return <SheetPrimitive.Root data-slot="sheet" {...props} />;
}

function SheetTrigger({ ...props }: React.ComponentProps<typeof SheetPrimitive.Trigger>) {
  return <SheetPrimitive.Trigger data-slot="sheet-trigger" {...props} />;
}

function SheetClose({ ...props }: React.ComponentProps<typeof SheetPrimitive.Close>) {
  return <SheetPrimitive.Close data-slot="sheet-close" {...props} />;
}

function SheetPortal({ ...props }: React.ComponentProps<typeof SheetPrimitive.Portal>) {
  return <SheetPrimitive.Portal data-slot="sheet-portal" {...props} />;
}

function SheetOverlay({
  className,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Overlay>) {
  return (
    <SheetPrimitive.Overlay
      data-slot="sheet-overlay"
      className={cn(
        'data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px]',
        className,
      )}
      {...props}
    />
  );
}

const KEYBOARD_MIN_HEIGHT_PX = 100;

function isTextInputElement(el: null | Element): el is HTMLElement {
  if (!(el instanceof HTMLElement)) return false;
  if (el.isContentEditable) return true;
  return el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT';
}

function findScrollableAncestor(el: HTMLElement, boundary: HTMLElement): null | HTMLElement {
  let current = el.parentElement;
  while (current && current !== boundary) {
    const { overflowY } = window.getComputedStyle(current);
    if (
      (overflowY === 'auto' || overflowY === 'scroll') &&
      current.scrollHeight > current.clientHeight
    ) {
      return current;
    }
    current = current.parentElement;
  }
  return null;
}

function scrollActiveInputIntoSheetView(container: HTMLElement) {
  const activeEl = document.activeElement;
  if (!isTextInputElement(activeEl) || !container.contains(activeEl)) return;

  const scrollParent = findScrollableAncestor(activeEl, container);
  if (!scrollParent) return;

  const parentRect = scrollParent.getBoundingClientRect();
  const elRect = activeEl.getBoundingClientRect();
  const bottomMargin = 12;
  const topMargin = 8;

  if (elRect.bottom > parentRect.bottom - bottomMargin) {
    const desiredDelta = elRect.bottom - (parentRect.bottom - bottomMargin);
    const maxDelta = Math.max(0, elRect.top - parentRect.top - topMargin);
    const safeDelta = Math.min(desiredDelta, maxDelta);
    if (safeDelta > 0) {
      scrollParent.scrollBy({ top: safeDelta, behavior: 'instant' });
    }
  } else if (elRect.top < parentRect.top + topMargin) {
    scrollParent.scrollBy({
      behavior: 'instant',
      top: elRect.top - (parentRect.top + topMargin),
    });
  }
}

/**
 * iOS WebKit shifts `visualViewport.offsetTop` / `window.scrollY` when focusing an input near
 * the bottom of a fixed Sheet, and often fails to restore it when the keyboard closes.
 */
function IosKeyboardViewportReset() {
  React.useEffect(() => {
    const initialScrollX = window.scrollX;
    const initialScrollY = window.scrollY;
    let timer: number | undefined;

    const resetIfKeyboardClosed = () => {
      const vv = window.visualViewport;
      const keyboardLikelyOpen = vv ? vv.height < window.innerHeight - 100 : false;
      if (keyboardLikelyOpen) return;

      const hasStaleOffset =
        (vv ? vv.offsetTop > 0 : false) ||
        window.scrollY !== initialScrollY ||
        window.scrollX !== initialScrollX;

      if (!hasStaleOffset) return;

      // If window.scrollY didn't change (only visualViewport.offsetTop is stuck), a 1px nudge
      // forces iOS WebKit to recalculate and snap the fixed Sheet back to the bottom edge.
      if (vv && vv.offsetTop > 0 && window.scrollY === initialScrollY) {
        window.scrollTo(initialScrollX, initialScrollY + 1);
      }
      requestAnimationFrame(() => {
        window.scrollTo(initialScrollX, initialScrollY);
      });
    };

    const scheduleReset = (delayMs: number) => {
      if (timer !== undefined) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        timer = undefined;
        if (!isTextInputElement(document.activeElement)) {
          resetIfKeyboardClosed();
          return;
        }
        const vv = window.visualViewport;
        if (vv && vv.height >= window.innerHeight - 100 && vv.offsetTop > 0) {
          resetIfKeyboardClosed();
        }
      }, delayMs);
    };

    const handleViewportResize = () => scheduleReset(60);
    const handleFocusOut = () => scheduleReset(120);

    const vv = window.visualViewport;
    if (vv && vv.offsetTop > 0 && vv.height >= window.innerHeight - 100) {
      resetIfKeyboardClosed();
    }
    vv?.addEventListener('resize', handleViewportResize);
    document.addEventListener('focusout', handleFocusOut);

    return () => {
      if (timer !== undefined) window.clearTimeout(timer);
      vv?.removeEventListener('resize', handleViewportResize);
      document.removeEventListener('focusout', handleFocusOut);
    };
  }, []);

  return null;
}

function useSheetViewportPinning(
  side: 'top' | 'left' | 'right' | 'bottom',
  contentRef: React.RefObject<null | HTMLDivElement>,
): undefined | React.CSSProperties {
  const [viewportStyle, setViewportStyle] = React.useState<undefined | React.CSSProperties>(
    undefined,
  );

  React.useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;

    const timers: number[] = [];

    const clearTimers = () => {
      while (timers.length > 0) {
        const id = timers.pop();
        if (id !== undefined) window.clearTimeout(id);
      }
    };

    const syncViewport = () => {
      const layoutHeight = window.innerHeight;
      const isKeyboardOpen = vv.height < layoutHeight - KEYBOARD_MIN_HEIGHT_PX;
      const hasInputFocused =
        contentRef.current !== null &&
        isTextInputElement(document.activeElement) &&
        contentRef.current.contains(document.activeElement);

      if (!isKeyboardOpen && !(vv.offsetTop > 0 && hasInputFocused)) {
        setViewportStyle((prev) => (prev === undefined ? prev : undefined));
        return;
      }

      const vvTop = Math.max(0, Math.round(vv.offsetTop));
      const vvHeight = Math.max(0, Math.round(vv.height));

      let nextStyle: React.CSSProperties;
      if (side === 'left' || side === 'right') {
        nextStyle = {
          bottom: 'auto',
          top: `${vvTop}px`,
          height: `${vvHeight}px`,
        };
      } else if (side === 'bottom') {
        const keyboardOffset = Math.max(0, Math.round(layoutHeight - (vv.offsetTop + vv.height)));
        nextStyle = {
          maxHeight: `${vvHeight}px`,
          bottom: `${keyboardOffset}px`,
        };
      } else {
        nextStyle = {
          top: `${vvTop}px`,
          maxHeight: `${vvHeight}px`,
        };
      }

      setViewportStyle((prev) => {
        if (
          prev &&
          prev.top === nextStyle.top &&
          prev.height === nextStyle.height &&
          prev.bottom === nextStyle.bottom &&
          prev.maxHeight === nextStyle.maxHeight
        ) {
          return prev;
        }
        return nextStyle;
      });

      if (contentRef.current && isKeyboardOpen) {
        const container = contentRef.current;
        requestAnimationFrame(() => scrollActiveInputIntoSheetView(container));
      }
    };

    const handleFocusIn = () => {
      clearTimers();
      syncViewport();
      timers.push(window.setTimeout(syncViewport, 80));
      timers.push(window.setTimeout(syncViewport, 220));
    };

    const handleFocusOut = () => {
      clearTimers();
      timers.push(window.setTimeout(syncViewport, 120));
    };

    syncViewport();
    vv.addEventListener('resize', syncViewport);
    vv.addEventListener('scroll', syncViewport);
    window.addEventListener('resize', syncViewport);
    const node = contentRef.current;
    node?.addEventListener('focusin', handleFocusIn);
    node?.addEventListener('focusout', handleFocusOut);

    return () => {
      clearTimers();
      vv.removeEventListener('resize', syncViewport);
      vv.removeEventListener('scroll', syncViewport);
      window.removeEventListener('resize', syncViewport);
      node?.removeEventListener('focusin', handleFocusIn);
      node?.removeEventListener('focusout', handleFocusOut);
    };
  }, [side, contentRef]);

  return viewportStyle;
}

function SheetContent({
  ref,
  style,
  children,
  className,
  side = 'right',
  onOpenAutoFocus = (event) => {
    event.preventDefault();
    if (event.currentTarget instanceof HTMLElement) {
      event.currentTarget.focus({ preventScroll: true });
    }
  },
  ...props
}: {
  side?: 'top' | 'left' | 'right' | 'bottom';
} & React.ComponentProps<typeof SheetPrimitive.Content>) {
  const contentRef = React.useRef<null | HTMLDivElement>(null);

  const viewportStyle = useSheetViewportPinning(side, contentRef);

  const mergedRef = React.useCallback(
    (node: null | HTMLDivElement) => {
      contentRef.current = node;
      if (typeof ref === 'function') {
        ref(node);
      } else if (ref) {
        ref.current = node;
      }
    },
    [ref],
  );

  return (
    <SheetPortal>
      <IosKeyboardViewportReset />
      <SheetOverlay />
      <SheetPrimitive.Content
        tabIndex={-1}
        ref={mergedRef}
        data-slot="sheet-content"
        onOpenAutoFocus={onOpenAutoFocus}
        style={viewportStyle ? { ...style, ...viewportStyle } : style}
        className={cn(
          'bg-background data-[state=open]:animate-in data-[state=closed]:animate-out fixed z-50 flex flex-col gap-4 shadow-lg transition ease-in-out outline-none data-[state=closed]:duration-250 data-[state=open]:duration-300',
          side === 'right' &&
            'data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right inset-y-0 right-0 w-3/4 border-l sm:max-w-sm',
          side === 'left' &&
            'data-[state=closed]:slide-out-to-left data-[state=open]:slide-in-from-left inset-y-0 left-0 w-3/4 border-r sm:max-w-sm',
          side === 'top' &&
            'data-[state=closed]:slide-out-to-top data-[state=open]:slide-in-from-top inset-x-0 top-0 h-auto border-b',
          side === 'bottom' &&
            'data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom inset-x-0 bottom-0 h-auto border-t',
          className,
        )}
        {...props}
      >
        {children}
        <SheetPrimitive.Close className="ring-offset-background focus:ring-ring data-[state=open]:bg-secondary absolute top-3.5 right-3.5 flex size-8 items-center justify-center rounded-md opacity-70 transition-opacity hover:opacity-100 focus:ring-2 focus:ring-offset-2 focus:outline-hidden disabled:pointer-events-none">
          <XIcon className="size-4" />
          <span className="sr-only">Close</span>
        </SheetPrimitive.Close>
      </SheetPrimitive.Content>
    </SheetPortal>
  );
}

function SheetHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="sheet-header"
      className={cn('flex shrink-0 flex-col gap-1.5 p-4', className)}
      {...props}
    />
  );
}

function SheetFooter({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="sheet-footer"
      className={cn('mt-auto flex shrink-0 flex-col gap-2 p-4', className)}
      {...props}
    />
  );
}

function SheetTitle({ className, ...props }: React.ComponentProps<typeof SheetPrimitive.Title>) {
  return (
    <SheetPrimitive.Title
      data-slot="sheet-title"
      className={cn('text-foreground font-semibold', className)}
      {...props}
    />
  );
}

function SheetDescription({
  className,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Description>) {
  return (
    <SheetPrimitive.Description
      data-slot="sheet-description"
      className={cn('text-muted-foreground text-sm', className)}
      {...props}
    />
  );
}

export {
  Sheet,
  SheetTrigger,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetFooter,
  SheetTitle,
  SheetDescription,
};
