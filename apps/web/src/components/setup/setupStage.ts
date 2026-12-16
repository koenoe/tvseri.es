/**
 * The geometry of Finish setting up's preview art, shared by the art
 * (`SetupPreview.tsx`) and its ghost (`SetupStageGhost.tsx`): only boxes,
 * corners, offsets and rotations, never a look, so the ghost's shapes sit
 * where the art will and can't drift from it.
 */

/** The services step's 3×2 grid of logos */
export const STAGE_GRID = 'grid grid-cols-3 gap-2.5';
/** A service's logo tile, as on the Connected apps card */
export const STAGE_TILE =
  'block size-12 rounded-[13px] md:size-15 md:rounded-16';

/** Watching and Watched: three posters fanned out */
export const FAN_FRAME =
  'relative flex h-[156px] w-[240px] items-center justify-center lg:w-[264px]';
export const FAN_POSTER = 'absolute aspect-2/3 overflow-hidden rounded-10';
export const FAN_CENTER = 'z-2 w-[96px] lg:w-[104px]';
export const FAN_LEFT =
  'w-[84px] -translate-x-[62px] translate-y-2 -rotate-9 lg:w-[92px] lg:-translate-x-[74px]';
export const FAN_RIGHT =
  'w-[84px] translate-x-[62px] translate-y-2 rotate-9 lg:w-[92px] lg:translate-x-[74px]';
/** Each fan poster's name (`data-slot` on the art, `data-placeholder` on the ghost: `e2e` parity) */
export const FAN_SLOT = {
  center: 'setup-poster-center',
  left: 'setup-poster-left',
  right: 'setup-poster-right',
} as const;

/** The username step: the address pill over its "available" line */
export const ADDRESS_COLUMN =
  'flex min-w-0 max-w-full flex-col items-center gap-2.5';
export const ADDRESS_PILL =
  'inline-flex max-w-full items-center gap-0.5 rounded-full px-4.5 py-2.5 text-body-sm font-semibold';
export const ADDRESS_PREFIX = 'shrink-0 font-medium whitespace-nowrap';
export const ADDRESS_HANDLE = 'min-w-0 truncate';
export const ADDRESS_CHECK =
  'ml-2.5 grid size-5 shrink-0 place-items-center rounded-full';
export const ADDRESS_NOTE = 'text-caption';

/** The history step: services stacked, the sync wire, tvseri.es */
export const HISTORY_ROW =
  'flex items-center justify-center gap-2.5 @[820px]:gap-4';
export const HISTORY_STACK = 'flex items-center';
/** Each stacked service's offset, by its place: two that sync, then Plex (`setupPreview.ts`) */
export const HISTORY_STACKED: ReadonlyArray<string> = [
  'relative z-3',
  'relative z-2 -ml-4 translate-y-1 @[820px]:-ml-3',
  'relative z-1 -ml-4 -translate-y-1 @[820px]:-ml-3',
];
export const WIRE = 'flex shrink-0 items-center gap-1.5';
export const WIRE_DOTS = 'flex items-center gap-1.5';
export const WIRE_DOT = 'size-[5px] rounded-full';
export const WIRE_DOT_COUNT = 3;
/** The wire's arrow, its icon size */
export const WIRE_ARROW = 14;
export const HISTORY_HOME =
  'relative grid size-12 shrink-0 place-items-center rounded-[13px] @[820px]:size-15 @[820px]:rounded-16';
