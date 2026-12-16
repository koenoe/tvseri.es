import type { ReactNode } from 'react';

import { APP_CARD_CLASS } from '@/components/connections/AppCard';
import {
  APP_TOGGLE_CLASS,
  EXTENSION_NOTE_CLASS,
  EXTENSION_NOTE_ICON,
  EXTENSION_NOTE_TEXT,
  GROUP_NOTE_CLASS,
} from '@/components/connections/layout';
import { PULSE } from '@/components/ui/ghost/ghosts';
import { GHOST_FILL, GHOST_FILL_OVER } from '@/components/ui/row/RowGhosts';
import cn from '@/lib/cn';

import {
  HISTORY_MORE_CLASS,
  HISTORY_SLOT_INDICES,
  historySlotClass,
} from '../viewportFit';

const BAR = cn('block rounded-4', GHOST_FILL);
const BAR_OVER = cn('block rounded-4', GHOST_FILL_OVER);
const TOGGLE = cn(
  'ml-auto block w-20 rounded-full max-md:ml-0',
  APP_TOGGLE_CLASS,
  GHOST_FILL_OVER,
);
const MORE_CLASS = cn('flex justify-center pt-1', HISTORY_MORE_CLASS);
const PLEX_GROUP = 'flex flex-col gap-4 border-t border-white/8 pt-8';

/** A closed app card: logo, name, status line and its toggle */
function CardGhost({
  className,
  titleWidth = 'w-28',
}: Readonly<{ className?: string; titleWidth?: string }>) {
  const cardClass = cn(APP_CARD_CLASS, GHOST_FILL, className);
  const titleClass = cn(BAR_OVER, 'h-5', titleWidth);
  return (
    <div className={cardClass}>
      <div className="grid grid-cols-[48px_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 p-6 md:flex md:gap-4">
        <span className={cn('size-12 shrink-0 rounded-12', GHOST_FILL_OVER)} />
        <span className="flex min-w-0 flex-col gap-2 max-md:col-span-2">
          <span className={titleClass} />
          <span className="flex items-center gap-2">
            <span
              className={cn('size-2 shrink-0 rounded-full', GHOST_FILL_OVER)}
            />
            <span className={cn(BAR_OVER, 'h-3.5 w-24')} />
          </span>
        </span>
        <span className={TOGGLE} />
      </div>
    </div>
  );
}

/** A note's icon and words: one bar per line */
function NoteGhost({ width }: Readonly<{ width: string }>) {
  return (
    <div className={GROUP_NOTE_CLASS}>
      <span className={cn(BAR, 'size-3.5 shrink-0')} />
      <span className={cn(BAR, 'h-3.5 max-w-full', width)} />
    </div>
  );
}

/** The extension's note: two lines below `sm`, as the line draws it */
function ExtensionNoteGhost() {
  const line = (width: string) => (
    <span className="flex h-5 items-center">
      <span className={cn(BAR, 'h-3.5', width)} />
    </span>
  );
  return (
    <div className={EXTENSION_NOTE_CLASS}>
      <span className={EXTENSION_NOTE_ICON}>
        <span className={cn(BAR, 'size-3.5')} />
      </span>
      <span className={cn(EXTENSION_NOTE_TEXT, 'sm:hidden')}>
        {line('w-28')}
        {line('w-40')}
      </span>
      <span className={cn(BAR, 'h-3.5 w-56 max-w-full max-sm:hidden')} />
    </div>
  );
}

/** A group's heading: the dot and title, the note on the right */
function GroupHeadGhost({
  note,
  titleWidth,
}: Readonly<{ note: ReactNode; titleWidth: string }>) {
  return (
    <div className="flex min-h-6 items-center justify-between gap-x-4 gap-y-1 max-md:flex-col max-md:items-start">
      <span className="flex items-center gap-3">
        <span className={cn('size-2 shrink-0 rounded-full', GHOST_FILL)} />
        <span className={cn(BAR, 'h-4', titleWidth)} />
      </span>
      {note}
    </div>
  );
}

const EXTENSION_NOTE_GHOST = <ExtensionNoteGhost />;
const PLEX_NOTE_GHOST = <NoteGhost width="w-28" />;

/** The Media server group (Plex) before it streams in */
export function PlexGroupGhost({
  pulse = false,
}: Readonly<{ pulse?: boolean }>) {
  const groupClass = cn(PLEX_GROUP, pulse && PULSE);
  return (
    <div aria-hidden={pulse || undefined} className={groupClass}>
      <GroupHeadGhost note={PLEX_NOTE_GHOST} titleWidth="w-28" />
      <CardGhost titleWidth="w-20" />
    </div>
  );
}

/**
 * Bring in your history's groups before they stream in: the services the
 * viewport fits and More, then Plex. `pulse` where it stands alone (the
 * step's own fallback); the page's skeleton pulses as one.
 */
export default function HistoryGhost({
  pulse = false,
}: Readonly<{ pulse?: boolean }>) {
  const ghostClass = cn('flex flex-col gap-8', pulse && PULSE);
  return (
    <div aria-hidden={pulse || undefined} className={ghostClass}>
      <div className="flex flex-col gap-4">
        <GroupHeadGhost note={EXTENSION_NOTE_GHOST} titleWidth="w-36" />
        <div className="flex flex-col gap-4">
          {HISTORY_SLOT_INDICES.map((key) => (
            <CardGhost className={historySlotClass(key)} key={key} />
          ))}
          <div className={MORE_CLASS}>
            <span className={cn('block h-9 w-36 rounded-full', GHOST_FILL)} />
          </div>
        </div>
      </div>
      <PlexGroupGhost />
    </div>
  );
}
