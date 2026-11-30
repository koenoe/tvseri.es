import { XIcon } from 'lucide-react';
import { Dialog as SheetPrimitive } from 'radix-ui';
import type * as React from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

function Sheet({ ...props }: React.ComponentProps<typeof SheetPrimitive.Root>) {
  return <SheetPrimitive.Root data-slot="sheet" {...props} />;
}

function SheetPortal({
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Portal>) {
  return <SheetPrimitive.Portal data-slot="sheet-portal" {...props} />;
}

function SheetOverlay({
  className,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Overlay>) {
  const classes = cn(
    'data-open:animate-in data-closed:animate-out data-closed:fade-out-0 data-open:fade-in-0 bg-black/80 duration-100 data-ending-style:opacity-0 data-starting-style:opacity-0 supports-backdrop-filter:backdrop-blur-xs fixed inset-0 z-50',
    className,
  );
  return (
    <SheetPrimitive.Overlay
      className={classes}
      data-slot="sheet-overlay"
      {...props}
    />
  );
}

function SheetContent({
  className,
  children,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Content>) {
  const classes = cn(
    'bg-background data-open:animate-in data-closed:animate-out data-closed:slide-out-to-left-10 data-open:slide-in-from-left-10 data-closed:fade-out-0 data-open:fade-in-0 fixed z-50 flex flex-col bg-clip-padding text-sm shadow-lg transition duration-200 ease-in-out inset-y-0 left-0 h-full w-3/4 border-r sm:max-w-sm',
    className,
  );
  return (
    <SheetPortal>
      <SheetOverlay />
      <SheetPrimitive.Content
        className={classes}
        data-slot="sheet-content"
        {...props}
      >
        {children}
        <SheetPrimitive.Close asChild data-slot="sheet-close">
          <Button
            className="absolute top-4 right-4"
            size="icon-sm"
            variant="ghost"
          >
            <XIcon />
            <span className="sr-only">Close</span>
          </Button>
        </SheetPrimitive.Close>
      </SheetPrimitive.Content>
    </SheetPortal>
  );
}

function SheetHeader({ className, ...props }: React.ComponentProps<'div'>) {
  const classes = cn('gap-1.5 p-6 flex flex-col', className);
  return <div className={classes} data-slot="sheet-header" {...props} />;
}

function SheetTitle({
  className,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Title>) {
  const classes = cn('text-foreground text-base font-medium', className);
  return (
    <SheetPrimitive.Title
      className={classes}
      data-slot="sheet-title"
      {...props}
    />
  );
}

function SheetDescription({
  className,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Description>) {
  const classes = cn('text-muted-foreground text-sm', className);
  return (
    <SheetPrimitive.Description
      className={classes}
      data-slot="sheet-description"
      {...props}
    />
  );
}

export { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle };
