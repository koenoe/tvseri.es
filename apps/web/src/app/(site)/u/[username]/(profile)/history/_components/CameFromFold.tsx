'use client';

import { formatGrouped } from '@tvseri.es/utils';
import { AnimatePresence } from 'motion/react';
import Link from 'next/link';
import { useCallback, useId, useState } from 'react';

import FoldPresence from '@/components/motion/FoldPresence';
import MaxMotion from '@/components/motion/MaxMotion';
import useMaxFeatures from '@/components/motion/useMaxFeatures';
import {
  chevronDownGlyph,
  closeGlyph,
  routeGlyph,
} from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import { SourceLogo } from '@/components/ui/source/SourceTag';
import cn from '@/lib/cn';
import useOwnSearchParams from '@/lib/navigation/useOwnSearchParams';
import { type CameFrom, EVERYTHING, parseFrom } from '@/lib/profile/cameFrom';
import { sourceLabel } from '@/lib/watchSource/look';

import { historyHref } from '../_lib/historyHref';
import { useDiaryJump } from '../_lib/useDiaryJump';
import CameFromList from './CameFromList';
import { CAME_FROM_HEADING, CAME_FROM_ROW } from './cameFromStyles';
import JumpHeadingText from './JumpHeadingText';

/** Shut and filtered, the row is white like a picked month */
const ROW_PICKED = 'bg-white text-ink';
const ROW_PLAIN = 'bg-white/5 text-white';

/** The row's × (Show everything): 28px, 4px from the row's end */
const CLEAR =
  'relative mr-1.5 flex size-7 shrink-0 items-center justify-center rounded-full text-[rgb(23_23_23/0.7)] transition-colors hover:bg-black/8';

/**
 * Came from in History's sidebar (HS Final 3): at the top of Jump to's own
 * scroll box, so the sticky sidebar never grows. One 40px row, shut by
 * default, says the current choice (white while a source is picked, its ×
 * clearing it); open, it lists the sources with counts (`CameFromList`),
 * folding as the years do. The source comes from the URL (`?from=`), so
 * the diary's links and Back keep the row in step.
 */
export default function CameFromFold({
  basePath,
  list,
}: Readonly<{ basePath: string; list: CameFrom }>) {
  const query = useOwnSearchParams((pathname) => pathname === basePath);
  const from = parseFrom(query.get('from'));
  const [open, setOpen] = useState(false);
  const [touched, setTouched] = useState(false);
  const live = useMaxFeatures() !== null;
  const folds = touched && live;
  const listId = useId();
  const headingId = useId();
  const toggle = useCallback(() => {
    setTouched(true);
    setOpen((now) => !now);
  }, []);
  const close = useCallback(() => setOpen(false), []);
  const jump = useDiaryJump();

  const picked = from ? list.rows.find((row) => row.source === from) : null;
  const label = picked ? picked.label : from ? sourceLabel(from) : EVERYTHING;
  const count = picked ? picked.count : from ? null : list.everything;
  const shutPicked = from !== null && !open;
  const rowClasses = cn(CAME_FROM_ROW, shutPicked ? ROW_PICKED : ROW_PLAIN);
  const countClasses = cn(
    'ml-auto text-meta font-normal tabular-nums',
    shutPicked ? 'text-[rgb(23_23_23/0.6)]' : 'text-white/60',
  );
  // a source the list doesn't count is said without one
  const named = picked ? picked.name : from ? label : list.everythingName;
  const name = `Came from: ${named}`;
  const icon = from ? (
    <SourceLogo source={from} />
  ) : (
    <Icon glyph={routeGlyph} size={16} />
  );
  const everything = historyHref(basePath, {});
  const chevronClasses = cn(
    // contrast-exempt: the chevron icon
    'text-white/50 transition-transform duration-200',
    open && 'rotate-180',
  );
  return (
    <section aria-labelledby={headingId} className="mb-6">
      <div className={CAME_FROM_HEADING}>
        <JumpHeadingText id={headingId} title="Came from" />
      </div>
      <div className={rowClasses}>
        <button
          aria-controls={listId}
          aria-expanded={open}
          aria-label={name}
          className="flex h-full min-w-0 flex-1 cursor-pointer items-center gap-2.5 pr-2.5 pl-3 text-left"
          onClick={toggle}
          type="button"
        >
          {icon}
          <span className="truncate">{label}</span>
          {count === null ? null : (
            <span className={countClasses}>{formatGrouped(count)}</span>
          )}
          {shutPicked ? null : (
            <Icon
              className={chevronClasses}
              glyph={chevronDownGlyph}
              size={16}
            />
          )}
        </button>
        {shutPicked ? (
          <Link
            aria-label="Show everything"
            className={CLEAR}
            href={everything}
            onClick={jump}
          >
            <Icon glyph={closeGlyph} size={16} />
          </Link>
        ) : null}
      </div>
      <MaxMotion>
        <AnimatePresence initial={false}>
          {open ? (
            <FoldPresence appear={folds} key="list">
              <div className="pt-1.5" id={listId}>
                <CameFromList
                  basePath={basePath}
                  from={from}
                  list={list}
                  onPick={close}
                />
              </div>
            </FoldPresence>
          ) : null}
        </AnimatePresence>
      </MaxMotion>
    </section>
  );
}
