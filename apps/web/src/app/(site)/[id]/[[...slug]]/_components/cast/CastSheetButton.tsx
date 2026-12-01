'use client';

import type { ReactNode } from 'react';

import useLazySheet from '@/components/ui/dialog/useLazySheet';
import { createLoader } from '@/lib/lazy/createLoader';
import { requestJson } from '@/lib/series/useCachedJson';
import { useShow } from '../../_lib/ShowProvider';
import { castAndCrewUrl } from './castSheetData';

// A plain loader, not `next/dynamic`: a chunk that failed is tried again on
// the next press (`loadSheet`), since `open` is already true and its effect
// would not run again
const sheet = createLoader(() =>
  import('./CastSheet').then((module) => module.default),
);

/**
 * What opens the cast & crew sheet: the phone stack, the row's "+N". The
 * faces inside stay server-rendered (`children`); this only adds the press.
 * The sheet's code and its list load on a sign of intent (hover, focus) or
 * the press, together, so it opens at once with its rows' skeleton at worst.
 */
export default function CastSheetButton({
  children,
  className,
  label,
  total,
}: Readonly<{
  children: ReactNode;
  className: string;
  /** the button's name: its faces are decorative */
  label: string;
  /** everyone the sheet lists, for its header */
  total: number;
}>) {
  const series = useShow();
  const { onOpenChange, open, Sheet: CastSheet, show } = useLazySheet(sheet);
  const preload = () => {
    sheet.preload();
    requestJson(castAndCrewUrl(series.id));
  };
  const press = () => {
    requestJson(castAndCrewUrl(series.id));
    show();
  };
  return (
    <>
      <button
        aria-haspopup="dialog"
        aria-label={label}
        className={className}
        onClick={press}
        onFocus={preload}
        onPointerEnter={preload}
        type="button"
      >
        {children}
      </button>
      {CastSheet ? (
        <CastSheet
          onOpenChange={onOpenChange}
          open={open}
          title={series.title}
          total={total}
        />
      ) : null}
    </>
  );
}
