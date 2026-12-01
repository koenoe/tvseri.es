'use client';

import type { WatchSource } from '@tvseri.es/schemas';
import { plural } from '@tvseri.es/utils';
import { LayoutGroup } from 'motion/react';
import Link from 'next/link';
import { type MouseEvent, useCallback, useId, useRef, useState } from 'react';

import MaxMotion from '@/components/motion/MaxMotion';
import { usePillGlide } from '@/components/motion/usePillGlide';
import YearsFold from '@/components/ui/fold/YearsFold';
import { calendarGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';

import type { MonthKey, JumpYear as Year } from '@/lib/profile/diary';
import { historyHref } from '../_lib/historyHref';
import { useDiaryJump } from '../_lib/useDiaryJump';
import JumpYear from './JumpYear';
import { JUMP_WEEK, JUMP_YEARS, JUMP_YEARS_FOLD } from './jumpStyles';

type Week = Readonly<{ episodes: number; last: string | null }>;

const WEEK = `${JUMP_WEEK} bg-[rgb(0_255_255/0.07)] text-body-sm font-semibold text-white shadow-[inset_0_0_0_1px_rgb(0_255_255/0.18)] max-lg:text-body`;

const weekLine = ({ episodes, last }: Week) =>
  last ? `${plural(episodes, 'episode')} · ${last}` : 'No episodes yet';

/**
 * Jump to: This week (the owner's way back to now), then the years with
 * their episodes; the open year lists its months with episodes, and the
 * month you're reading is white. A month is a link to the list from that
 * month down (`?month=`). Reading on into another year opens that year,
 * whichever year you opened before; within a year your pick stays, so a
 * nudge of the page while you pick a month never shuts it. A year you open
 * folds into its scroll box's view (`JumpYear`). Shared by the sidebar and
 * the phone's sheet (`onPick` closes the sheet). The sidebar folds the years like Stats does
 * (`fold`), keeping the year the page opened at in view; the sheet lists
 * them all.
 */
export default function JumpList({
  active,
  basePath,
  fold,
  from = null,
  index,
  onPick,
  week,
}: Readonly<{
  /** The month at the top of the diary, white */
  active: MonthKey | null;
  /** `/u/alex/history` */
  basePath: string;
  /**
   * The sidebar's fold: `opened` is the year the page opened at, fixed, so
   * the list doesn't grow and shrink as the scroll moves through the years
   */
  fold?: Readonly<{ opened: number | null }>;
  /** The source picked in Came from: every link keeps it */
  from?: WatchSource | null;
  index: ReadonlyArray<Year>;
  onPick?: () => void;
  /** This week so far, the owner only */
  week: Week | null;
}>) {
  const group = useId();
  const activeYear = active
    ? Number(active.slice(0, 4))
    : (index[0]?.year ?? null);
  const [open, setOpen] = useState(activeYear);
  // the year the viewer opened, which folds into view (`JumpYear`)
  const [asked, setAsked] = useState<number | null>(null);
  const [touched, setTouched] = useState(false);
  // A new active year (a scroll, a jump) reopens the list at it. Kept as the
  // year last seen, not compared with the year the pick was made in: back
  // there, an old pick would come back
  const [seenYear, setSeenYear] = useState(activeYear);
  if (activeYear !== seenYear) {
    setSeenYear(activeYear);
    setOpen(activeYear);
    setAsked(null);
  }
  const jump = useDiaryJump();
  // the months' pill glides to a month pressed; a scroll moves it at once
  const years = useRef<HTMLDivElement>(null);
  const glide = usePillGlide(years, active ?? '');
  const pick = useCallback(
    (event: MouseEvent<HTMLAnchorElement>) => {
      glide();
      jump(event, onPick);
    },
    [glide, jump, onPick],
  );
  // stable for the memoised years: a scroll moves `active` many times a second
  const toggle = useCallback((year: number) => {
    setTouched(true);
    setAsked(year);
    setOpen((now) => (now === year ? null : year));
  }, []);

  const rows = index.map((year) => {
    const yearActive = activeYear === year.year ? active : null;
    const yearOpen = open === year.year;
    const row = (
      <JumpYear
        active={yearActive}
        animate={touched}
        basePath={basePath}
        from={from}
        key={year.year}
        onPick={pick}
        onToggle={toggle}
        open={yearOpen}
        reveal={asked === year.year}
        year={year}
      />
    );
    return { row, year: year.year };
  });

  const weekHref = historyHref(basePath, { from });
  return (
    <MaxMotion>
      {week ? (
        <Link className={WEEK} href={weekHref} onClick={pick}>
          <Icon className="text-cyan" glyph={calendarGlyph} size={16} />
          This week
          <span className="ml-auto text-meta font-medium text-white/60 max-lg:text-body-sm">
            {weekLine(week)}
          </span>
        </Link>
      ) : null}
      {/* one offset parent for every month's row (`usePillGlide`) */}
      <div className="relative" ref={years}>
        <LayoutGroup id={group}>
          {fold ? (
            <YearsFold
              className={JUMP_YEARS_FOLD}
              reveal={activeYear ?? null}
              rows={rows}
              selected={fold.opened}
            />
          ) : (
            <ul className={JUMP_YEARS}>
              {rows.map((item) => (
                <li key={item.year}>{item.row}</li>
              ))}
            </ul>
          )}
        </LayoutGroup>
      </div>
    </MaxMotion>
  );
}
