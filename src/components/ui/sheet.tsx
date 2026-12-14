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

function isTextInputElement(el: null | Element): boolean {
  if (!(el instanceof HTMLElement)) return false;
  if (el.isContentEditable) return true;
  return el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT';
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

function SheetContent({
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
  return (
    <SheetPortal>
      <IosKeyboardViewportReset />
      <SheetOverlay />
      <SheetPrimitive.Content
        tabIndex={-1}
        data-slot="sheet-content"
        onOpenAutoFocus={onOpenAutoFocus}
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
      className={cn('flex flex-col gap-1.5 p-4', className)}
      {...props}
    />
  );
}

function SheetFooter({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="sheet-footer"
      className={cn('mt-auto flex flex-col gap-2 p-4', className)}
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
