'use client';

import type { WatchSource } from '@tvseri.es/schemas';
import { useCallback } from 'react';

import type { CameFrom } from '@/lib/profile/cameFrom';
import { sourceLabel } from '@/lib/watchSource/look';

import PickPill from '../../_components/pick/PickPill';
import PickSheet from '../../_components/pick/PickSheet';
import CameFromList from './CameFromList';

/**
 * The phone's Came from (HS Final 4): a second pill beside Jump in each
 * month header (Jump's own look), opening the same rows in the sheet Jump
 * uses. Words only (`PickPill`): with an icon the two pills and "September
 * 2026" outgrow a 390px phone's 326px column and the header breaks onto
 * three lines.
 */
export function CameFromButton({
  from,
  onOpen,
}: Readonly<{ from: WatchSource | null; onOpen: () => void }>) {
  const name = from ? `Came from: ${sourceLabel(from)}` : undefined;
  return (
    <PickPill
      label="Came from"
      name={name}
      onOpen={onOpen}
      picked={from !== null}
    />
  );
}

/** The sheet: a pick closes it, and the diary swaps under it */
export default function CameFromSheet({
  basePath,
  from,
  list,
  onOpenChange,
  open,
}: Readonly<{
  basePath: string;
  from: WatchSource | null;
  list: CameFrom;
  onOpenChange: (open: boolean) => void;
  open: boolean;
}>) {
  const close = useCallback(() => onOpenChange(false), [onOpenChange]);
  return (
    <PickSheet onOpenChange={onOpenChange} open={open} title="Came from">
      <CameFromList
        basePath={basePath}
        from={from}
        list={list}
        onPick={close}
      />
    </PickSheet>
  );
}
