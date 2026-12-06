'use client';

import type { ReactNode } from 'react';

import { Dialog } from '@/components/ui/dialog/Dialog';

/**
 * A pick's sheet (History's Came from, Watching's Status): its rows
 * (`PickRows`) mounted only while it is open; a pick closes it
 */
export default function PickSheet({
  children,
  onOpenChange,
  open,
  title,
}: Readonly<{
  children: ReactNode;
  onOpenChange: (open: boolean) => void;
  open: boolean;
  title: string;
}>) {
  return (
    <Dialog
      className="max-sm:bg-ground-deep"
      onOpenChange={onOpenChange}
      open={open}
      title={title}
    >
      {open ? children : null}
    </Dialog>
  );
}
