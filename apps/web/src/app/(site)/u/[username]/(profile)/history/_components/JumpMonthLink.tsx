'use client';

import type { WatchSource } from '@tvseri.es/schemas';
import { plural } from '@tvseri.es/utils';
import Link from 'next/link';
import { type MouseEvent, memo } from 'react';

import cn from '@/lib/cn';

import type { JumpMonth } from '@/lib/profile/diary';
import { historyHref } from '../_lib/historyHref';
import { JUMP_MONTH } from './jumpStyles';

/**
 * A month in Jump to: a link to the diary from that month down (its year
 * folds the months open, `JumpYear`); the month you're reading draws the
 * white pill, which glides to a month you press (`usePillGlide` in
 * `JumpList`, as the Library's shelves and the settings menu do); reading on
 * by scrolling moves it at once.
 */
function JumpMonthLink({
  basePath,
  from = null,
  month,
  on,
  onPick,
}: Readonly<{
  basePath: string;
  /** The source picked in Came from: a jump keeps it */
  from?: WatchSource | null;
  month: JumpMonth;
  on: boolean;
  onPick: (event: MouseEvent<HTMLAnchorElement>) => void;
}>) {
  const href = historyHref(basePath, { from, month: month.key });
  const label = `${month.title}, ${plural(month.episodes, 'episode')}`;
  const linkClasses = cn(
    'relative text-meta text-white/80 transition-colors hover:bg-white/6 max-lg:text-body',
    JUMP_MONTH,
    on && 'font-semibold text-[#171717] hover:bg-transparent',
  );
  const countClasses = cn(
    'relative ml-auto tabular-nums max-lg:text-body-sm',
    on ? 'font-normal text-[rgb(23_23_23/0.6)]' : 'text-white/60',
  );
  return (
    <li>
      <Link
        aria-current={on ? 'true' : undefined}
        aria-label={label}
        className={linkClasses}
        href={href}
        onClick={onPick}
      >
        {on ? (
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-8 bg-white"
            data-pill=""
          />
        ) : null}
        <span className="relative">{month.label}</span>
        <span className={countClasses}>{month.episodes}</span>
      </Link>
    </li>
  );
}

const MemoJumpMonthLink = memo(JumpMonthLink);
MemoJumpMonthLink.displayName = 'JumpMonthLink';

export default MemoJumpMonthLink;
