import Link from 'next/link';

import { HIT_Y } from '@/components/ui/button/hitArea';
import { calendarGlyph, chevronRightGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import cn from '@/lib/cn';
import { libraryPath } from '@/lib/routing/profilePath';

/** 36px tall, 44 to the pointer; one line even with a long handle in it */
const LINK = cn(
  'relative inline-flex h-9 max-w-full items-center gap-1 rounded-10 bg-white/10 pr-3 pl-3.5 text-body-sm font-medium whitespace-nowrap transition-[background-color,scale] duration-150 ease-out hover:bg-white/14 active:scale-96',
  HIT_Y[4],
);

/**
 * Nothing dated and nothing waiting for a date: a heading, one sentence and
 * the way to the library. A visitor's names the owner, never "you".
 */
export default function CalendarEmpty({
  owner,
  username,
}: Readonly<{ owner: boolean; username: string }>) {
  const href = libraryPath(username);
  const who = owner
    ? 'a series you watch, save or finish'
    : `a series ${username} watches, saves or finishes`;
  // only the handle gives way (handles run to 30 characters, older ones longer)
  const library = owner ? (
    'Your library'
  ) : (
    <span className="flex min-w-0">
      <span className="truncate">{username}</span>
      <span className="shrink-0">’s library</span>
    </span>
  );
  return (
    <div className="flex flex-col items-start gap-3 rounded-16 bg-black/22 p-7 max-md:p-5">
      <span className="flex size-10 items-center justify-center rounded-12 bg-white/6 text-white/75">
        <Icon glyph={calendarGlyph} size={18} />
      </span>
      <h2 className="text-title-3">Nothing coming up yet</h2>
      <p className="max-w-140 text-body-sm leading-[22px] text-pretty wrap-anywhere text-white/72">
        When {who} gets a new episode or season, its date shows on this
        calendar. Renewed series without a date wait under it.
      </p>
      <Link className={LINK} href={href}>
        {library}
        <Icon glyph={chevronRightGlyph} size={13} />
      </Link>
    </div>
  );
}
