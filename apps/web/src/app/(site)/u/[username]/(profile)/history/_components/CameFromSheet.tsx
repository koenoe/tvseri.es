'use client';

import type { WatchSource } from '@tvseri.es/schemas';
import { useCallback } from 'react';

import { Dialog } from '@/components/ui/dialog/Dialog';
import cn from '@/lib/cn';
import type { CameFrom } from '@/lib/profile/cameFrom';
import { sourceLabel } from '@/lib/watchSource/look';

import CameFromList from './CameFromList';
import { JUMP_PILL } from './JumpSheet';

/** Picked, the pill turns white (the line above the diary names the source) */
const PICKED = 'bg-white text-[#171717]';

/**
 * The phone's Came from (HS Final 4): a second pill beside Jump in each
 * month header (Jump's own look), opening the same rows in the sheet Jump
 * uses. Words only, picked or not, so it never changes width: with an icon
 * the two pills and "September 2026" outgrow a 390px phone's 326px column
 * and the header breaks onto three lines.
 */
export function CameFromButton({
  from,
  onOpen,
}: Readonly<{ from: WatchSource | null; onOpen: () => void }>) {
  const classes = cn(JUMP_PILL, 'pl-3', from && PICKED);
  const name = from ? `Came from: ${sourceLabel(from)}` : undefined;
  return (
    <button
      aria-haspopup="dialog"
      aria-label={name}
      className={classes}
      onClick={onOpen}
      type="button"
    >
      Came from
    </button>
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
    <Dialog
      className="max-sm:bg-ground-deep"
      onOpenChange={onOpenChange}
      open={open}
      title="Came from"
    >
      {open ? (
        <CameFromList
          basePath={basePath}
          from={from}
          list={list}
          onPick={close}
        />
      ) : null}
    </Dialog>
  );
}
