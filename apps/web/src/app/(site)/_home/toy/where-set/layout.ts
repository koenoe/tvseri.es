import type { CSSProperties } from 'react';

/**
 * Where are they set?'s layout, shared by the toy (`WhereSet`, `MapPins`,
 * `PlaceDetail`) and its placeholder (`WhereSetGhost`). A plain module: the
 * explorer is a client island, the placeholder renders on the server.
 */

/**
 * The card: the map beside the place's show from lg, stacked below that: the 680px map and its 28px gap need a
 * card over 1,000px wide before the show beside it has room (at 800 the
 * side-by-side card would run 164px past the page).
 */
export const WHERE_CARD =
  'flex flex-col gap-4 rounded-16 bg-black/25 p-4 md:px-7 md:py-6 lg:grid lg:grid-cols-[680px_minmax(0,1fr)] lg:gap-7';

export const MAP_BOX = 'relative aspect-[680/293] w-full lg:w-[680px]';

/**
 * The place's show: 16:9 on a phone (166px at 360, room for the chip, the logo
 * and the facts), the map's own ratio from md (the two read as equal panels,
 * 286px at 768). The frame that draws it is the link (`PlaceDetail`'s `FRAME`); the
 * arrows sit on it.
 */
export const DETAIL =
  'relative min-w-0 aspect-video md:aspect-[680/293] lg:aspect-auto';

export const DETAIL_FRAME =
  'image-rim absolute inset-0 block overflow-hidden rounded-12 bg-[#14181a]';

/**
 * "Set in {place}": it leaves the arrows their room on its right
 * (`--arrows-room`, set by the tile)
 */
export const DETAIL_CHIP =
  'absolute top-3 left-3 z-2 h-7 max-w-[calc(100%-24px-var(--arrows-room,0px))] md:top-4 md:left-4 md:max-w-[calc(100%-32px-var(--arrows-room,0px))]';

/**
 * The title's box, as tall as the Card variant's logo box (`TitleArt`): the
 * shows' titles cross-fade in it, each on its foot, so a written title in
 * two lines grows up from it
 */
export const DETAIL_TITLE = 'relative block h-11 w-full md:h-14';

/** The "Set in" chip's and the arrows' dark backing: they read on bright art (not glass) */
export const DETAIL_BACKING = 'bg-[rgb(15_20_20/0.55)]';

/**
 * The previous and next arrows (the rows' circles at 32px, 8px apart): top
 * right, on the "Set in" chip's line (their middles level with its 28px
 * pill: 26px down on a phone, 30 from md) and at its inset, so the foot is
 * the title's and the facts' alone
 */
export const DETAIL_ARROWS =
  'absolute top-2.5 right-3 z-3 flex gap-2 md:top-3.5 md:right-4';

/** What the arrows take of the chip's line: two 32px circles, their 8px gap and 12px more */
export const ARROWS_ROOM = { '--arrows-room': '84px' } as CSSProperties;
