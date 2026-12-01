'use client';

import type { SeriesCirclePerson } from '@tvseri.es/schemas';
import { type ReactNode, useState } from 'react';

import useBackCloses from '@/components/ui/dialog/useBackCloses';
import { createLoader } from '@/lib/lazy/createLoader';
import { useLoader } from '@/lib/lazy/useLoader';
import useOpenedOnce from '@/lib/lazy/useOpenedOnce';

import { useShow } from '../../_lib/ShowProvider';

// A plain loader, not `next/dynamic`: a chunk that failed is tried again on
// the next press, as cast & crew's
const sheet = createLoader(() =>
  import('./CircleSheet').then((module) => module.default),
);

/**
 * What opens Your circle's sheet: the "+N in your circle" of the card's
 * row and of the line. The people came with the page, so the sheet's code
 * is all it loads: on a sign of intent (hover, focus) or the press.
 */
export default function CircleSheetTrigger({
  children,
  className,
  people,
}: Readonly<{
  children: ReactNode;
  className: string;
  people: ReadonlyArray<SeriesCirclePerson>;
}>) {
  const show = useShow();
  const [open, setOpen] = useState(false);
  const opened = useOpenedOnce(open);
  const [CircleSheet, loadSheet] = useLoader(sheet, open);
  // Back closes it, as every side panel
  const dismiss = useBackCloses(open, () => setOpen(false));
  const handleOpenChange = (next: boolean) => {
    if (!next) {
      dismiss();
    }
  };
  const press = () => {
    loadSheet();
    setOpen(true);
  };
  return (
    <>
      <button
        aria-haspopup="dialog"
        className={className}
        onClick={press}
        onFocus={sheet.preload}
        onPointerEnter={sheet.preload}
        type="button"
      >
        {children}
      </button>
      {opened && CircleSheet ? (
        <CircleSheet
          onOpenChange={handleOpenChange}
          open={open}
          people={people}
          title={show.title}
        />
      ) : null}
    </>
  );
}
