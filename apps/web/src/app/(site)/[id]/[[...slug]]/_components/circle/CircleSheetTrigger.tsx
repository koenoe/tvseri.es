'use client';

import type { SeriesCirclePerson } from '@tvseri.es/schemas';
import type { ReactNode } from 'react';

import useLazySheet from '@/components/ui/dialog/useLazySheet';
import { createLoader } from '@/lib/lazy/createLoader';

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
  const series = useShow();
  const { onOpenChange, open, Sheet: CircleSheet, show } = useLazySheet(sheet);
  return (
    <>
      <button
        aria-haspopup="dialog"
        className={className}
        onClick={show}
        onFocus={sheet.preload}
        onPointerEnter={sheet.preload}
        type="button"
      >
        {children}
      </button>
      {CircleSheet ? (
        <CircleSheet
          onOpenChange={onOpenChange}
          open={open}
          people={people}
          title={series.title}
        />
      ) : null}
    </>
  );
}
