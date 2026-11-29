'use client';

import type { WatchSource } from '@tvseri.es/schemas';
import { formatGrouped } from '@tvseri.es/utils';
import Link from 'next/link';

import { closeGlyph, routeGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import { SourceLogo } from '@/components/ui/source/SourceTag';
import type { MonthKey } from '@/lib/profile/diary';
import { sourceLabel } from '@/lib/watchSource/look';

import { historyHref } from '../_lib/historyHref';
import { useDiaryJump } from '../_lib/useDiaryJump';

/** The status line's Show everything: the phone Jump pill's 32px button */
const CLEAR =
  'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-white/8 px-3 text-meta font-medium whitespace-nowrap text-white transition-[background-color,scale] duration-150 ease-out hover:bg-white/12 active:scale-96';

/**
 * Over the diary while one source shows (HS Final 3 and 4): what is on and
 * how many, and Show everything, said here because the sidebar scrolls out
 * of sight on a long page (and a phone has none). Not sticky: the glass
 * header is the only sticky bar.
 */
export function FilterStatus({
  basePath,
  from,
  total,
}: Readonly<{
  basePath: string;
  from: WatchSource;
  /** The source's episodes; null while the counts can't be read */
  total: number | null;
}>) {
  const jump = useDiaryJump();
  const label = sourceLabel(from);
  return (
    <div className="mb-2 flex min-h-11 items-center gap-2.5 rounded-12 bg-white/5 py-1.5 pr-1.5 pl-3.5 text-body-sm text-white/80">
      <SourceLogo source={from} />
      <p className="min-w-0 flex-1 truncate leading-5">
        <span className="max-md:hidden">Showing </span>
        <b className="font-semibold text-white">{label}</b>
        {total === null ? null : (
          <>
            {' · '}
            <span className="tabular-nums">{formatGrouped(total)}</span>
            <span className="max-md:hidden">
              {' '}
              {total === 1 ? 'episode' : 'episodes'}
            </span>
          </>
        )}
      </p>
      <Link className={CLEAR} href={basePath} onClick={jump}>
        <Icon glyph={closeGlyph} size={13} />
        Show everything
      </Link>
    </div>
  );
}

type Month = Readonly<{ key: MonthKey; title: string }>;

/** Its way on: the status line's 32px pill */
const GO = CLEAR;

/** Show everything beside it, the same pill outlined */
const EVERYTHING =
  'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-meta font-medium whitespace-nowrap text-white shadow-[inset_0_0_0_1px_rgb(255_255_255/0.2)] transition-[background-color,scale] duration-150 ease-out hover:bg-white/6 active:scale-96 max-md:hidden';

/**
 * A month the source never touched (HS States 5), under its unchanged
 * header: what was looked for, the nearest month with some (older first,
 * the one the diary goes on to; else the next newer one), and the ways
 * out. `month`: null for a source with nothing at all.
 */
export function FilterZero({
  basePath,
  from,
  month,
  next,
}: Readonly<{
  basePath: string;
  from: WatchSource;
  month: Month | null;
  next: Month | null;
}>) {
  const jump = useDiaryJump();
  const label = sourceLabel(from);
  const title = month
    ? `Nothing from ${label} in ${month.title}`
    : `Nothing from ${label}`;
  const nextHref = next ? historyHref(basePath, { from, month: next.key }) : '';
  return (
    <div className="flex flex-col items-start gap-3 pt-7 pb-2 pl-[88px] max-md:gap-2.5 max-md:px-1 max-md:pt-[18px]">
      <Icon
        className="text-white/60 max-md:hidden"
        glyph={routeGlyph}
        size={16}
      />
      <p className="text-[17px] font-semibold leading-6 max-md:text-body">
        {title}
      </p>
      {next ? (
        <p className="max-w-[520px] text-meta text-white/60">
          The next month with some is {next.title}.
        </p>
      ) : null}
      <div className="mt-1 flex gap-2.5 max-md:mt-0">
        {next ? (
          <Link className={GO} href={nextHref} onClick={jump}>
            <span className="max-md:hidden">
              Go to the next month with some
            </span>
            <span className="md:hidden">Go to {next.title}</span>
          </Link>
        ) : null}
        {/* a phone's status line above has it */}
        <Link className={EVERYTHING} href={basePath} onClick={jump}>
          <Icon glyph={closeGlyph} size={13} />
          Show everything
        </Link>
      </div>
    </div>
  );
}
