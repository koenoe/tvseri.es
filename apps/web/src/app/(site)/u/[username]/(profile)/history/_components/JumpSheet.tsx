'use client';

import type { WatchSource } from '@tvseri.es/schemas';
import { useCallback } from 'react';

import { Dialog } from '@/components/ui/dialog/Dialog';
import { calendarGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import type { JumpYear, ThisWeek } from '@/lib/profile/diary';
import { PICK_PILL } from '../../_components/pick/pickStyles';
import { useActiveMonth } from '../_lib/activeMonth';
import JumpList from './JumpList';

export function JumpButton({ onOpen }: Readonly<{ onOpen: () => void }>) {
  return (
    <button
      aria-haspopup="dialog"
      className={PICK_PILL}
      onClick={onOpen}
      type="button"
    >
      <Icon glyph={calendarGlyph} size={13} />
      Jump
    </button>
  );
}

/** Only mounted while the sheet is open */
function SheetList({
  basePath,
  from,
  index,
  onPick,
  week,
}: Readonly<{
  basePath: string;
  from: WatchSource | null;
  index: ReadonlyArray<JumpYear>;
  onPick: () => void;
  week: ThisWeek | null;
}>) {
  // read here, so a closed sheet doesn't re-render on every scrolled month
  const active = useActiveMonth();
  return (
    <JumpList
      active={active}
      basePath={basePath}
      from={from}
      index={index}
      onPick={onPick}
      week={week}
    />
  );
}

/**
 * The phone's Jump to: the same list as the sidebar in a bottom sheet. A
 * pick closes it; the jump goes on underneath.
 */
export default function JumpSheet({
  basePath,
  from,
  index,
  onOpenChange,
  open,
  week,
}: Readonly<{
  basePath: string;
  from: WatchSource | null;
  index: ReadonlyArray<JumpYear>;
  onOpenChange: (open: boolean) => void;
  open: boolean;
  week: ThisWeek | null;
}>) {
  const close = useCallback(() => onOpenChange(false), [onOpenChange]);
  return (
    <Dialog
      className="max-sm:bg-ground-deep"
      onOpenChange={onOpenChange}
      open={open}
      title="Jump to"
    >
      <SheetList
        basePath={basePath}
        from={from}
        index={index}
        onPick={close}
        week={week}
      />
    </Dialog>
  );
}
