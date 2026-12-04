'use client';

import { plural } from '@tvseri.es/utils';
import { AnimatePresence } from 'motion/react';
import type { CSSProperties, ReactNode } from 'react';

import FoldPresence from '@/components/motion/FoldPresence';
import cn from '@/lib/cn';

import {
  BINGE_WELL,
  BINGE_WELL_HEAD,
  BINGE_WELL_NOTE,
  BINGE_WELL_TITLE,
  LADDER_AXIS,
  LADDER_BAR_HEIGHT,
  LADDER_COLUMNS,
  LADDER_DATE,
  LADDER_HALF_ROW,
  LADDER_LABEL,
  LADDER_LINES,
  LADDER_ROW,
  WELL_NOTE,
  WELL_NOTE_GROUPED,
} from './layout';
import type { AxisTick, BingePlan, LadderRow } from './plan';

/** The panel and its head: shared with the placeholder */
export function LadderWell({
  children,
  note,
  title,
}: Readonly<{ children: ReactNode; note: string; title: ReactNode }>) {
  return (
    <div className={BINGE_WELL}>
      <div className={BINGE_WELL_HEAD}>
        <b className={BINGE_WELL_TITLE}>{title}</b>
        <span className={BINGE_WELL_NOTE}>{note}</span>
      </div>
      {children}
    </div>
  );
}

/** "9 seasons, 186 episodes" */
const wellTitle = (seasons: ReadonlyArray<number>) =>
  `${plural(seasons.length, 'season')}, ${plural(
    seasons.reduce((sum, count) => sum + count, 0),
    'episode',
  )}`;

const percent = (share: number) => `${(share * 100).toFixed(2)}%`;

/** A tick or line the narrower axis below xl leaves out */
const wideOnly = (tick: AxisTick) =>
  tick.narrow ? undefined : 'max-xl:hidden';

/** Under 360px the axis is too short for a month beside Tonight: lines only */
const TICK_ROOM = 'max-[359px]:hidden';

/**
 * The bar, from its season's first night to its last: the whole track,
 * clipped to its stretch, so a switch or another show eases the clip (no
 * layout, no stretched ends); at least as long as it is tall
 */
const BAR = cn(
  'absolute inset-x-0 top-1/2 -translate-y-1/2 bg-white/90 transition-[clip-path] duration-320 ease-sheet motion-reduce:transition-none',
  LADDER_BAR_HEIGHT,
);

/** The finale's ring at the axis' end */
const FINALE =
  'absolute top-1/2 right-0 size-3.5 -translate-y-1/2 rounded-full bg-[#101314] shadow-[inset_0_0_0_2.5px_var(--color-cyan),0_0_12px_rgb(0_255_255/0.45)]';

/** The dashed halfway line, and its label under the rows */
const HALF_LINE = 'absolute inset-y-0 border-l border-dashed border-white/22';
const HALF_LABEL =
  'absolute top-0 -translate-x-1/2 rounded-6 bg-white/6 px-1.5 text-[11px]/5 font-semibold whitespace-nowrap text-white/70 tabular-nums';

const barStyle = (row: LadderRow) =>
  ({
    // the bar's ends as insets of the track: at least the bar's height
    // (10px, 8 on a phone) long, its round end kept
    clipPath: `inset(0 min(${percent(1 - row.to)}, calc(100% - ${percent(row.from)} - var(--bar))) 0 ${percent(row.from)} round 999px)`,
  }) as CSSProperties;

function Row({
  dated,
  kind,
  row,
}: Readonly<{
  dated: boolean;
  kind: keyof typeof LADDER_ROW;
  row: LadderRow;
}>) {
  const label = cn(LADDER_LABEL, row.last && 'text-white');
  const date = cn(
    LADDER_DATE,
    row.last && 'font-bold text-white',
    !dated && 'invisible',
  );
  const style = barStyle(row);
  const line = cn(LADDER_COLUMNS[kind], LADDER_ROW[kind]);
  return (
    <div className={line}>
      <span aria-hidden className={label}>
        {row.label}
      </span>
      <span aria-hidden className="relative h-full">
        <i className={BAR} style={style} />
        {row.last ? <i className={FINALE} /> : null}
      </span>
      <span aria-hidden className={date}>
        {row.date}
      </span>
      {dated ? <span className="sr-only">{row.text}</span> : null}
    </div>
  );
}

/**
 * When each season is done (a group's last, past ten seasons), on one axis
 * from tonight: a bar per row from its first night to its last, the month
 * lines (years on a long plan), the finale's ring and, on a grouped
 * ladder, the halfway line. Screen readers get the rows as a list of
 * sentences ("Season 3 done January 16, 2027").
 */
export default function BingeLadder({
  dated,
  plan,
  seasons,
}: Readonly<{
  /** false until the viewer's day is known: the dates keep their place */
  dated: boolean;
  plan: BingePlan;
  seasons: ReadonlyArray<number>;
}>) {
  const kind = plan.grouped ? 'grouped' : 'seasons';
  const columns = LADDER_COLUMNS[kind];
  const axis = cn(columns, LADDER_AXIS);
  const lines = cn(columns, LADDER_LINES);
  const halfRow = cn(columns, LADDER_HALF_ROW);
  const tickText = cn(
    'text-[11px]/5 font-medium whitespace-nowrap text-white/60 tabular-nums',
    TICK_ROOM,
    !dated && 'invisible',
  );
  // the month lines wait for the viewer's day, as their labels do
  const lineDrawn = dated ? undefined : 'invisible';
  const halfway = plan.halfway;
  const halfAt = halfway ? { left: percent(halfway.at) } : undefined;
  const halfLabel = cn(HALF_LABEL, !dated && 'invisible');
  const listLabel = plan.grouped
    ? 'When each group of seasons is done'
    : 'When each season is done';
  const note = plan.grouped ? WELL_NOTE_GROUPED : WELL_NOTE;
  return (
    <LadderWell note={note} title={wellTitle(seasons)}>
      <div className="relative [--bar:8px] lg:[--bar:10px]">
        <div aria-hidden className={axis}>
          <span />
          <span className="relative">
            <span className="absolute top-0 left-0 text-[11px]/5 font-semibold text-white/80">
              Tonight
            </span>
            {plan.ticks.map((tick) => {
              const at = { left: percent(tick.at) };
              const classes = cn(
                'absolute top-0 -translate-x-1/2',
                tickText,
                wideOnly(tick),
              );
              return (
                <span className={classes} key={tick.label} style={at}>
                  {tick.label}
                </span>
              );
            })}
          </span>
          <span />
        </div>
        <div aria-hidden className={lines}>
          <span />
          <span className="relative">
            <i className="absolute inset-y-0 left-0 w-px bg-white/16" />
            {plan.ticks.map((tick) => {
              const at = { left: percent(tick.at) };
              const classes = cn(
                'absolute inset-y-0 w-px bg-white/4.5',
                wideOnly(tick),
                lineDrawn,
              );
              return <i className={classes} key={tick.at} style={at} />;
            })}
            {halfway ? <i className={HALF_LINE} style={halfAt} /> : null}
          </span>
        </div>
        <ol aria-label={listLabel}>
          <AnimatePresence initial={false}>
            {plan.rows.map((row) => (
              <FoldPresence as="li" key={row.label}>
                <Row dated={dated} kind={kind} row={row} />
              </FoldPresence>
            ))}
          </AnimatePresence>
        </ol>
        {halfway ? (
          <div className={halfRow}>
            <span />
            <span className="relative">
              <span aria-hidden className={halfLabel} style={halfAt}>
                {halfway.label}
              </span>
              {dated ? <span className="sr-only">{halfway.text}</span> : null}
            </span>
            <span />
          </div>
        ) : null}
      </div>
    </LadderWell>
  );
}
