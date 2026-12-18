/**
 * The blocks under an opened pass, the services' and Plex's: a light
 * see-through layer of its colour, rows inside split by a hairline
 */
export const BLOCK = 'pass-block rounded-20 px-4';
export const GROUP = `${BLOCK} py-1 [&>*+*]:shadow-[inset_0_1px_0_rgb(255_255_255/0.08)]`;
export const ROW = 'flex min-h-16 items-center gap-4 py-2.5';
export const TITLE = 'text-[15px]/5.5 font-semibold';
/** The list under a pass, its ghost's too: a day, then its episodes */
export const EARLIER_DAY = `${TITLE} [:not(:first-child)>&]:mt-5`;
export const EARLIER_ROW =
  'grid grid-cols-[36px_minmax(0,1fr)] items-center gap-x-3 pt-3';
export const EARLIER_LINE = 'flex items-baseline justify-between gap-3';
export const LINE = 'text-meta text-pretty text-white/80';
