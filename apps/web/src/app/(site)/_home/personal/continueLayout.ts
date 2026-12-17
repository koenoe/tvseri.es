import type {
  LaneRowGhostLayout,
  LaneRowLayout,
} from '@/components/lane-row/laneRowLayout';
import { PAGE_COLUMN } from '@/components/ui/page/pageColumn';
import { SEGMENT_CLASS, SEGMENT_OFF } from '@/components/ui/progress/Segments';
import cn from '@/lib/cn';

/**
 * Continue watching's layout, shared by the loaded section
 * (`ContinueWatching`, `InProgressLane`, `InProgressRow`) and its placeholder
 * (`ContinueGhost`), so the placeholder's ghosts sit where the content lands
 * and the two cannot drift. The Up next card's own boxes are the shared
 * card's (`components/up-next/upNextLayout.ts`).
 * A plain module (no `'use client'`): the server-rendered placeholder reads
 * these as strings.
 */

export const CONTINUE_SECTION = cn(
  PAGE_COLUMN,
  'flex flex-col gap-[22px] md:gap-6',
);

export const CONTINUE_HEAD = 'flex min-h-8 items-center gap-3';

export const CONTINUE_TITLE = 'truncate text-title-2 text-white';

export const PROFILE_LABEL = 'Your profile';

/** The title row's "Your profile" (from md; the phone has it under the grid) */
export const PROFILE_BUTTON_HEAD = '-my-1.5 shrink-0 max-md:hidden';

/** Desktop-only sync note geometry shared by the link and its ghosts */
export const SYNC_NOTE_BOX =
  'hidden md:-my-1.5 md:-mr-1 md:inline-flex md:h-9 md:gap-2 md:px-3';

export const SYNC_NOTE_ICON = 'size-4 shrink-0';

/** Its count drops live as shows leave: equal-width digits */
export const PROFILE_BUTTON_PHONE = 'justify-self-start tabular-nums md:hidden';

/**
 * The one column is `minmax(0, 1fr)`: the row sizes the tile and the lane,
 * never their content (an implicit `auto` column would take a long nowrap
 * title's width)
 */
export const continueGrid = (hasLane: boolean, hasStrip = false) =>
  cn(
    'grid grid-cols-1 gap-3 md:gap-6',
    (hasLane || hasStrip) &&
      'lg:grid-cols-[minmax(0,1fr)_440px] lg:items-stretch',
    hasStrip && 'lg:grid-rows-[auto_1fr]',
  );

/**
 * A first sync's strip (`SyncStrip`) heads the side column on desktop, the
 * lane under it and the tile down both rows; first in the grid, so below
 * `lg` it sits under the title, above the tile. The placeholder takes the
 * same places while the hint says a strip showed (`data-home-strip`).
 */
export const STRIP_CELL = 'lg:col-start-2 lg:row-start-1';

export const TILE_BESIDE_STRIP = 'lg:col-start-1 lg:row-span-2 lg:row-start-1';

export const LANE_UNDER_STRIP = 'lg:col-start-2 lg:row-start-2';

/** The strip's box, shared with its placeholder: 116px tall, two rows */
export const SYNC_STRIP_BOX =
  'relative grid grid-cols-[36px_minmax(0,1fr)_14px] grid-rows-[36px_48px] items-center gap-x-3 gap-y-1.5 rounded-16 pt-3 pr-3 pb-3.5 pl-3.5';

/** Its second line: the posters and the count, from under the first line's start */
export const SYNC_STRIP_LINE_2 =
  'col-span-2 col-start-2 row-start-2 flex min-w-0 items-center gap-3';

/** Without Continue watching the strip heads Home's column alone, at the side column's width */
export const SYNC_STRIP_ALONE = cn(PAGE_COLUMN, 'flex flex-col md:items-start');

export const SYNC_STRIP_ALONE_WIDTH = 'w-full md:w-[440px]';

/** The placeholder's places while the hint says a strip showed */
export const GHOST_STRIP_ROWS =
  '[html[data-home-strip]_&]:lg:grid-rows-[auto_1fr]';

export const GHOST_STRIP_CELL =
  'hidden [html[data-home-strip]_&]:grid lg:col-start-2 lg:row-start-1';

export const GHOST_TILE_BESIDE_STRIP =
  '[html[data-home-strip]_&]:lg:col-start-1 [html[data-home-strip]_&]:lg:row-span-2 [html[data-home-strip]_&]:lg:row-start-1';

export const GHOST_LANE_UNDER_STRIP =
  '[html[data-home-strip]_&]:lg:col-start-2 [html[data-home-strip]_&]:lg:row-start-2';

/** The lane shows three compact rows under its head; the phone one */
export const LANE_ROWS = 3;

/** The rows under the lane's head */
const LANE_BODY = 'flex flex-col';

/** When the lane stretches beside the tile (3 rows), distribute rows evenly across its height */
export const laneBody = (stretch: boolean) =>
  cn(LANE_BODY, stretch && 'lg:flex-1 lg:justify-between');

/** Placeholder body: stretched for 3 rows, content-height for 1 or 2 */
export const LANE_GHOST_BODY = cn(
  LANE_BODY,
  "lg:flex-1 lg:justify-between [html[data-home-lane='1']_&]:lg:flex-none [html[data-home-lane='2']_&]:lg:flex-none",
);

/**
 * Beside the tile (lg): equal height to the Up next tile when 3 rows are shown
 * (`LANE_ROWS`), and only as tall as its rows when fewer than 3.
 */
export const laneStretches = (rows: number) => rows >= LANE_ROWS;

export const laneHeight = (stretch: boolean) =>
  stretch ? 'lg:flex lg:flex-col lg:self-stretch' : 'lg:self-start';

/** Placeholder height matching `laneHeight`: stretched unless hinted to 1 or 2 rows */
export const LANE_GHOST_HEIGHT =
  "lg:flex lg:flex-col lg:self-stretch [html[data-home-lane='1']_&]:lg:self-start [html[data-home-lane='2']_&]:lg:self-start";

/** The placeholder's rows past the hint's: the second goes for one, the third for one or two */
export const LANE_GHOST_ROW_BY_HINT = [
  undefined,
  "[html[data-home-lane='1']_&]:hidden",
  "[html[data-home-lane='1']_&]:hidden [html[data-home-lane='2']_&]:hidden",
];

export const LANE_TITLE_TEXT = 'In progress';

export const LANE_ROW_PHONE_HIDDEN = 'max-md:hidden';

/** A block: it sits inside the row's poster link */
const LANE_POSTER_BOX = 'block aspect-[2/3] w-12 shrink-0 rounded-6';

export const LANE_POSTER = cn(
  LANE_POSTER_BOX,
  'image-outline object-cover shadow-[0_8px_16px_-8px_rgb(0_0_0/0.8)]',
);

export const LANE_POSTER_EMPTY = cn(LANE_POSTER_BOX, 'bg-white/8');

/**
 * No box of its own on the lane's glass: a white/8 hairline over every row
 * after the first (a top border, so the phone's one row has none under it)
 */
const LANE_ROW =
  'relative flex items-center gap-4 border-white/8 border-t py-3 first:border-t-0 md:py-3.5';

export const IN_PROGRESS_ROW: LaneRowLayout = {
  code: 'home',
  count: 'text-caption whitespace-nowrap text-white/60 tabular-nums',
  // the meta line 10px under the segments (6px gap + 4px): the code badge
  // and its line get the air, the row keeps its height
  meta: 'mt-1 gap-2.5',
  row: LANE_ROW,
  text: 'flex min-w-0 flex-1 flex-col gap-1.5',
  title: 'truncate text-body-sm font-semibold text-white hover:underline',
  titleLine: 'flex items-baseline justify-between gap-2.5',
};

/** The rows' placeholder: the row's place and hairline (the grid pulses), empty segments */
export const IN_PROGRESS_ROW_GHOST: LaneRowGhostLayout = {
  row: LANE_ROW,
  segment: cn(SEGMENT_CLASS, SEGMENT_OFF),
};

/** Home's ⋯ on the Up next card and the rows: white glyph, the circle's own 2px white/20 border, hover brightens only the border */
export const CONTINUE_REMOTE =
  'bg-transparent text-white hover:bg-transparent aria-expanded:bg-transparent';

export const LANE_REMOTE = 'relative z-1';
