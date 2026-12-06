'use client';

import type { MouseEvent } from 'react';

import PickRows, { type PickOption } from '../../_components/pick/PickRows';
import PickSheet from '../../_components/pick/PickSheet';

/** Watching's Status sheet: History's Came from sheet and rows */
export default function WatchingStatusSheet({
  active,
  onOpenChange,
  onPick,
  open,
  options,
}: Readonly<{
  active: string;
  onOpenChange: (open: boolean) => void;
  onPick: (event: MouseEvent<HTMLAnchorElement>, key: string) => void;
  open: boolean;
  options: ReadonlyArray<PickOption>;
}>) {
  return (
    <PickSheet onOpenChange={onOpenChange} open={open} title="Status">
      <PickRows active={active} onPick={onPick} options={options} />
    </PickSheet>
  );
}
