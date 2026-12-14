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

function isTextInputElement(element: Element | null): boolean {
  if (!(element instanceof HTMLElement)) return false;
  const tag = element.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || element.isContentEditable;
}

function useRestoreViewportOnKeyboardClose(contentRef: React.RefObject<HTMLDivElement | null>) {
  React.useEffect(() => {
    if (typeof window === 'undefined') return;

    const lockedScrollY = window.scrollY;
    const timers: Array<ReturnType<typeof setTimeout>> = [];

    const clearTimers = () => {
      while (timers.length > 0) {
        const timer = timers.pop();
        if (timer) clearTimeout(timer);
      }
    };

    const resetViewport = () => {
      const vv = window.visualViewport;
      const isKeyboardClosed = !vv || vv.height >= window.innerHeight - 20;
      if (!isKeyboardClosed && isTextInputElement(document.activeElement)) return;

      if (window.scrollY === lockedScrollY) {
        window.scrollTo(0, lockedScrollY + 1);
      }
      window.scrollTo(0, lockedScrollY);

      const el = contentRef.current;
      if (el) {
        el.style.transform = 'translateZ(0)';
        requestAnimationFrame(() => {
          el.style.transform = '';
        });
      }
    };

    const scheduleReset = () => {
      clearTimers();
      // iOS keyboard dismiss animation takes ~250-350ms, so check at multiple intervals.
      timers.push(setTimeout(resetViewport, 100));
      timers.push(setTimeout(resetViewport, 300));
      timers.push(setTimeout(resetViewport, 500));
    };

    const handleFocusOut = () => {
      requestAnimationFrame(() => {
        if (!isTextInputElement(document.activeElement)) {
          scheduleReset();
        }
      });
    };

    const handleViewportChange = () => {
      const vv = window.visualViewport;
      if (
        vv &&
        vv.height >= window.innerHeight - 20 &&
        !isTextInputElement(document.activeElement)
      ) {
        scheduleReset();
      }
    };

    const vv = window.visualViewport;
    document.addEventListener('focusout', handleFocusOut);
    vv?.addEventListener('resize', handleViewportChange);
    vv?.addEventListener('scroll', handleViewportChange);

    return () => {
      clearTimers();
      document.removeEventListener('focusout', handleFocusOut);
      vv?.removeEventListener('resize', handleViewportChange);
      vv?.removeEventListener('scroll', handleViewportChange);
    };
  }, [contentRef]);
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
  const contentRef = React.useRef<HTMLDivElement>(null);
  useRestoreViewportOnKeyboardClose(contentRef);

  return (
    <SheetPortal>
      <SheetOverlay />
      <SheetPrimitive.Content
        ref={contentRef}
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
