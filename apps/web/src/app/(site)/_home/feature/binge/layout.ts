import cn from '@/lib/cn';

import { MOMENT_CARD } from '../../frame';
import type { NightsMode, PerNight } from './plan';

/**
 * The Binge calculator's layout, shared by the island (`BingeCalculator`
 * and its parts) and its placeholder (`BingeGhost`). A plain module: the
 * calculator is a client island, the placeholder renders on the server.
 *
 * One DOM order, head, hero, ladder, switches, button: a phone stacks it;
 * from lg the ladder's panel moves right, beside the rest.
 */

/** What the calculator starts on, before a click */
export const DEFAULT_PER_NIGHT: PerNight = 2;
export const DEFAULT_MODE: NightsMode = 'every';

/**
 * The breaker card, airier than `MOMENT_CARD` (an override: the date is the
 * hero and needs room): 20px in on a phone (16 under 360, as the moment
 * card), 48 from lg, where the panel
 * spans the rows of the column beside it and its last row takes the slack
 */
export const BINGE_CARD = cn(
  MOMENT_CARD,
  'flex flex-col px-5 max-[359px]:px-4 lg:grid lg:grid-cols-[392px_minmax(0,1fr)] lg:grid-rows-[auto_auto_auto_1fr] lg:gap-x-16 lg:p-12',
);

/** The column's parts from lg (the panel takes the other) */
const LEFT = 'lg:col-start-1';

/** The label, then the head 16px under it (20 from lg) */
export const BINGE_INTRO = cn(LEFT, 'flex flex-col gap-4 lg:gap-5');

/** The head: poster, the show's line, Another show */
export const BINGE_HEAD = 'flex h-15 items-center gap-3';

export const BINGE_POSTER =
  'image-rim relative h-15 w-10 shrink-0 overflow-hidden rounded-6';

export const BINGE_SHOW = 'flex min-w-0 flex-1 flex-col';

/** "The Office" */
export const BINGE_SHOW_TITLE =
  'truncate text-[15px]/[22px] font-semibold text-white';

/** "186 episodes · 76h 39m" */
export const BINGE_SHOW_FACTS = 'truncate text-meta text-white/60 tabular-nums';

/**
 * Another show: the quiet pill, its label from lg; on a phone a 36px
 * circle, its target 44 all round (4px past its edge)
 */
export const BINGE_ANOTHER =
  'after:absolute after:-inset-1 max-lg:w-9 max-lg:px-0 max-lg:has-[>svg:first-child]:pl-0';
export const BINGE_ANOTHER_LABEL = 'max-lg:hidden';
export const ANOTHER_LABEL = 'Another series';

/** The hero: "All done", the date, how far off, the plan's facts */
export const BINGE_HERO = cn(LEFT, 'mt-8 flex flex-col lg:mt-10');

export const BINGE_HERO_KICKER = 'text-meta font-medium text-white/60';
export const DONE_LABEL = 'All done';

/**
 * The date: the one big line, 1–2px left so it sits on the poster's edge
 * optically; a step smaller under 390px, so "Wed Sep 13, 2028" fits a 320
 */
export const BINGE_HERO_DATE =
  'mt-1 -ml-px block font-display text-[32px]/[38px] max-[389px]:text-[28px]/[38px] font-extrabold tracking-[-0.03em] whitespace-nowrap text-white tabular-nums lg:-ml-0.5 lg:text-[48px]/[56px]';

/** The roll's box: positioned, so the leaving date can slide out over it */
export const BINGE_HERO_ROLL = 'relative';

/** "1 year 3 months from tonight" */
export const BINGE_HERO_FAR =
  'pt-1 text-[15px]/[22px] font-semibold text-white/85 tabular-nums lg:text-[17px]/6';

/** "1h 39m a night · weekends · 47 nights": it may wrap under 360px */
export const BINGE_HERO_FACTS =
  'mt-1.5 text-[14px]/5 text-pretty text-white/60 tabular-nums lg:mt-2 lg:text-body lg:leading-6';
// contrast-exempt: a decorative separator, hidden from screen readers
export const BINGE_HERO_DOT = 'mx-0.5 text-white/30';

/** The ladder's panel: under the hero on a phone, the column's height from lg */
export const BINGE_WELL =
  'mt-7 flex flex-col rounded-12 bg-black/20 px-4 pt-5 pb-3 lg:col-start-2 lg:row-span-4 lg:row-start-1 lg:mt-0 lg:rounded-16 lg:p-8 lg:pb-6';

/** "9 seasons, 186 episodes" over "When each one is done"; one line from lg */
export const BINGE_WELL_HEAD =
  'mb-4.5 flex flex-col gap-0.5 lg:mb-7 lg:flex-row lg:items-baseline lg:justify-between lg:gap-3';
export const BINGE_WELL_TITLE =
  'text-tile-title whitespace-nowrap text-white tabular-nums lg:text-[16px]/6';
export const BINGE_WELL_NOTE =
  'text-[12px]/[18px] whitespace-nowrap text-white/60 lg:text-meta';
export const WELL_NOTE = 'When each one is done';
export const WELL_NOTE_GROUPED = 'seasons in fives';

/**
 * The ladder's grid: label, track, date. Wider label and date columns for
 * groups ("S11–15", "Nov ’27")
 */
export const LADDER_COLUMNS = {
  grouped:
    'grid grid-cols-[52px_minmax(0,1fr)_56px] gap-x-3 lg:grid-cols-[64px_minmax(0,1fr)_72px] lg:gap-x-4',
  seasons:
    'grid grid-cols-[26px_minmax(0,1fr)_52px] gap-x-3 lg:grid-cols-[36px_minmax(0,1fr)_64px] lg:gap-x-4',
} as const;

/** A row: 34px (42 from lg), a group's 40 (46) */
export const LADDER_ROW = {
  grouped: 'h-10 items-center lg:h-11.5',
  seasons: 'h-8.5 items-center lg:h-10.5',
} as const;

/** The axis' line of labels over the rows */
export const LADDER_AXIS = 'mb-1.5 h-5';

/** The month lines: from under the axis to the ladder's foot */
export const LADDER_LINES =
  'pointer-events-none absolute inset-x-0 top-6.5 bottom-0';

/** "S3"; the finale's in white */
export const LADDER_LABEL =
  'text-[12px]/4 font-semibold whitespace-nowrap text-white/60 tabular-nums lg:text-[13px]';

/** "Jan 16", right-aligned; the finale's white and bold */
export const LADDER_DATE =
  'text-right text-[13px]/4 font-medium whitespace-nowrap text-white/72 tabular-nums lg:text-[14px]';

/** A bar's thickness: 8px, 10 from lg */
export const LADDER_BAR_HEIGHT = 'h-2 lg:h-2.5';

/** The halfway line's label row under the rows */
export const LADDER_HALF_ROW = 'mt-1 h-6';

/** The switches: under the ladder on a phone, under the hero from lg */
export const BINGE_CONTROLS = cn(LEFT, 'mt-8 flex flex-col gap-5 lg:mt-10');

export const EACH_NIGHT_LABEL = 'Each night';
/** After Each night: every option says where its pace would land */
export const EACH_NIGHT_NOTE = '· where it lands';
export const NIGHTS_LABEL = 'Nights';

/**
 * Open the show, `ButtonLink`'s outline pill: 40px at its own width from
 * lg, on the column's last row; 44 and full width on a phone
 */
export const BINGE_OPEN = cn(
  LEFT,
  'mt-7 max-lg:h-11 max-lg:w-full lg:mt-8 lg:self-start lg:justify-self-start',
);
