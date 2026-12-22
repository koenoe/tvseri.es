import Link from 'next/link';
import type { ReactNode } from 'react';
import {
  chevronRightGlyph,
  refreshGlyph,
  warningGlyph,
} from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import cn from '@/lib/cn';
import type { HomeSyncNote } from '@/lib/home/syncNote';
import {
  type SyncNotePart,
  syncedNight,
  syncNoteParts,
} from '@/lib/home/syncNoteWords';
import { SYNC_NOTE_BOX, SYNC_NOTE_ICON } from './continueLayout';
import SyncClock from './SyncClock';

const BASE = cn(
  'relative min-w-0 max-w-full shrink items-center whitespace-nowrap rounded-full font-medium text-body-sm',
  'transition-[background-color,color,scale] duration-150 ease-out active:scale-[0.96]',
  'focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-2',
  'after:absolute after:inset-x-0 after:-inset-y-0.5',
  SYNC_NOTE_BOX,
);

const TONE_NEED = 'text-white hover:bg-white/6';
const TONE_CALM = 'text-white/60 hover:bg-white/6 hover:text-white/90';

/** The shared words (`syncNoteParts`), in the link's type */
function partOf(part: SyncNotePart, index: number, now: number): ReactNode {
  switch (part.kind) {
    case 'clock':
      return <SyncClock at={part.at} key={index} />;
    case 'night':
      return syncedNight(part.at, now);
    case 'sep':
      return (
        // contrast-exempt: decorative middle-dot separator (aria-hidden)
        <span aria-hidden="true" className="text-white/40" key={index}>
          {part.text}
        </span>
      );
    case 'strong':
      return (
        <strong className="font-semibold text-white" key={index}>
          {part.text}
        </strong>
      );
    case 'text':
      return part.text;
  }
}

/**
 * Last night's sync link inside Home's Continue watching title row, on
 * desktop (`md` and up); never alone, without the row.
 * Takes no extra height, so placeholders match with zero layout shift.
 */
export default function SyncNoteLink({
  note,
  now,
}: Readonly<{
  note: HomeSyncNote;
  now: number;
}>) {
  const isNeed = note.tone === 'need';
  const linkClass = cn(BASE, isNeed ? TONE_NEED : TONE_CALM);
  const leadingGlyph = isNeed ? warningGlyph : refreshGlyph;
  const label = syncNoteParts(note).map((part, index) =>
    partOf(part, index, now),
  );

  return (
    <Link className={linkClass} data-slot="sync-note" href={note.href}>
      <Icon className={SYNC_NOTE_ICON} glyph={leadingGlyph} size={16} />
      <span className="min-w-0 truncate tabular-nums">{label}</span>
      <Icon className="shrink-0" glyph={chevronRightGlyph} size={14} />
    </Link>
  );
}
