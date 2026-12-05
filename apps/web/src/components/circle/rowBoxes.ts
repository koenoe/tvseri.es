/**
 * The Circle row's boxes, shared by the rows and their placeholders so a ghost
 * is the row's exact size. Desktop: a row that shows less (someone else's
 * Circle, the show page's sheet) is shorter than your own, which has the match
 * line.
 */
const ROW =
  'relative grid items-center gap-3.5 rounded-16 p-4 md:gap-5 md:py-5 md:pr-5 md:pl-6';

/** The Follow button's cell */
const ACTION =
  'relative col-span-2 row-start-2 mt-0.5 flex items-center md:col-span-1 md:row-start-1 md:mt-0';

/** The chevron into their profile */
const GO = 'row-start-1 flex size-9 items-center justify-center rounded-full';

export type RowBoxes = Readonly<{ action: string; go: string; row: string }>;

export const ROW_BOXES: RowBoxes = {
  action: `${ACTION} col-start-1 md:col-start-2`,
  go: `${GO} col-start-2 md:col-start-3`,
  row: `${ROW} grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[minmax(0,1fr)_auto_auto]`,
};

/** A relation tag: "Follows you", "It’s you" */
export const TAG =
  'inline-flex h-[22px] shrink-0 items-center rounded-6 bg-white/10 px-2 text-[11px] leading-5 font-semibold whitespace-nowrap text-white/85';

/** A row's line under the name (the level, the last line) */
export const ROW_LINE =
  'flex min-w-0 items-center gap-2 text-meta whitespace-nowrap';

export const LINE = {
  level: 'mt-1 h-5',
  name: 'h-6',
  watching: 'mt-1.5 h-5',
} as const;

export const LIST = 'm-0 flex list-none flex-col gap-3 p-0';

/** A phone has no header, so the lists start 8px under the tabs */
export const PAGE = 'flex flex-col gap-6 max-md:pt-2';

/** The parity marker on the first row and the first ghost row */
export const FIRST_ROW = 'circle-row';
