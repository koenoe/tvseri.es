import { formatGrouped, plural } from '@tvseri.es/utils';
import Link from 'next/link';
import type { ReactNode } from 'react';
import {
  chevronRightGlyph,
  refreshGlyph,
  warningGlyph,
} from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import cn from '@/lib/cn';
import type { HomeSyncNote, SyncProblemKind } from '@/lib/home/syncNote';
import SyncClock from './SyncClock';

const BASE = cn(
  'relative inline-flex min-w-0 max-w-full shrink items-center whitespace-nowrap rounded-full font-medium',
  'transition-[background-color,color,scale] duration-150 ease-out active:scale-[0.96]',
  'focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-2',
  // Phone (.syl.p): 32px visible, 44px touch target; Desktop (.syl): 36px overhanging the 32px row
  '-mr-2 h-8 gap-1.5 px-2 text-meta after:absolute after:inset-x-0 after:-inset-y-1.5',
  'md:-my-1.5 md:-mr-1 md:h-9 md:gap-2 md:px-3 md:text-body-sm md:after:-inset-y-0.5',
);

const TONE_NEED = 'text-white hover:bg-white/6';
const TONE_CALM = 'text-white/60 hover:bg-white/6 hover:text-white/90';

const SEP = (
  // contrast-exempt: decorative middle-dot separator (aria-hidden)
  <span aria-hidden="true" className="text-white/40">
    {' · '}
  </span>
);

function Strong({ children }: Readonly<{ children: ReactNode }>) {
  return <strong className="font-semibold text-white">{children}</strong>;
}

const PROBLEM_DESKTOP_TAIL: Readonly<Record<SyncProblemKind, string>> = {
  'profile-changed': 'changed profile',
  'signed-out': 'signed you out',
  'sync-stopped': 'sync stopped',
};

const PROBLEM_DESKTOP_ACTION: Readonly<Record<SyncProblemKind, string>> = {
  'profile-changed': 'switch back',
  'signed-out': 'reconnect',
  'sync-stopped': 'check',
};

function desktopLabel(note: HomeSyncNote): ReactNode {
  switch (note.kind) {
    case 'multiple-need-you':
      return (
        <>
          <Strong>{note.count} services need you</Strong>
          {SEP}
          {note.firstName} first
        </>
      );
    case 'problem':
      return (
        <>
          <Strong>
            {note.serviceName} {PROBLEM_DESKTOP_TAIL[note.problem]}
          </Strong>
          {SEP}
          {PROBLEM_DESKTOP_ACTION[note.problem]}
        </>
      );
    case 'synced-and-review':
      return (
        <>
          Last night
          {SEP}
          <Strong>{plural(note.writtenTotal, 'episode')}</Strong> from{' '}
          {note.serviceNames}
          {SEP}
          <Strong>{formatGrouped(note.reviewTotal)} to review</Strong>
        </>
      );
    case 'synced':
      return (
        <>
          Last night
          {SEP}
          <Strong>{plural(note.writtenTotal, 'episode')}</Strong> from{' '}
          {note.serviceNames}
        </>
      );
    case 'review':
      return (
        <>
          <Strong>{formatGrouped(note.reviewTotal)} to review</Strong> from{' '}
          {note.serviceNames}
        </>
      );
    case 'nothing-new':
      return (
        <>
          Synced <SyncClock at={note.syncedAt} />
          {SEP}
          nothing new
        </>
      );
  }
}

function phoneLabel(note: HomeSyncNote): ReactNode {
  switch (note.kind) {
    case 'multiple-need-you':
      return <Strong>{note.count} need you</Strong>;
    case 'problem':
      if (note.problem === 'signed-out') {
        return <Strong>Reconnect {note.serviceName}</Strong>;
      }
      if (note.problem === 'profile-changed') {
        return <Strong>Check {note.serviceName}</Strong>;
      }
      return <Strong>{note.serviceName} stopped</Strong>;
    case 'synced-and-review':
      return (
        <>
          <Strong>{formatGrouped(note.writtenTotal)} new</Strong>
          {SEP}
          <Strong>{formatGrouped(note.reviewTotal)} to review</Strong>
        </>
      );
    case 'synced':
      return (
        <>
          <Strong>{formatGrouped(note.writtenTotal)} new</Strong> last night
        </>
      );
    case 'review':
      return <Strong>{formatGrouped(note.reviewTotal)} to review</Strong>;
    case 'nothing-new':
      return 'Nothing new';
  }
}

/**
 * Last night's sync link inside Home's Continue watching title row (or alone in
 * its slot when the viewer has nothing in progress). Takes no extra height, so
 * placeholders match with zero layout shift.
 */
export default function SyncNoteLink({
  className,
  note,
}: Readonly<{
  className?: string;
  note: HomeSyncNote;
}>) {
  const isNeed = note.tone === 'need';
  const linkClass = cn(BASE, isNeed ? TONE_NEED : TONE_CALM, className);
  const leadingGlyph = isNeed ? warningGlyph : refreshGlyph;
  const desktop = desktopLabel(note);
  const phone = phoneLabel(note);

  return (
    <Link className={linkClass} data-slot="sync-note" href={note.href}>
      <Icon
        className="size-[15px] shrink-0 md:size-4"
        glyph={leadingGlyph}
        size={16}
      />
      <span className="min-w-0 truncate tabular-nums">
        <span className="max-md:hidden">{desktop}</span>
        <span className="md:hidden">{phone}</span>
      </span>
      <Icon
        className="shrink-0 max-md:hidden"
        glyph={chevronRightGlyph}
        size={14}
      />
    </Link>
  );
}
