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

/** The map (680 × 293 from lg; the card's width at that ratio below it) */
export const MAP_BOX = 'relative aspect-[680/293] w-full lg:w-[680px]';

/**
 * The place's show: one tile, as tall as the map from lg (the grid row's
 * 293px; it stretches), stacked under the map below that: 16:9 on a phone
 * (166px at 360, room for the chip, the logo and the facts), the map's own
 * ratio from md (the two read as equal panels, 286px at 768). The frame
 * that draws it is the link (`DETAIL_LINK`); the dots sit beside it, above.
 */
export const DETAIL =
  'relative min-w-0 aspect-video md:aspect-[680/293] lg:aspect-auto';

/** The tile's picture frame (12px corners, the image rim), filling `DETAIL` */
export const DETAIL_FRAME =
  'image-rim absolute inset-0 block overflow-hidden rounded-12 bg-[#14181a]';

/** The shade over the backdrops, in their own picture layer (`PICTURE_LAYER`): the title and facts sit on it */
export const DETAIL_SHADE =
  'absolute inset-0 bg-[linear-gradient(0deg,rgb(14_16_17/0.85),rgb(14_16_17/0.45)_35%,rgb(14_16_17/0)_65%)]';

/** "Set in {place}": top left, 12px in on a phone, 16 from md; it leaves the arrows their room on its right (`--arrows-room`, set by the tile) */
export const DETAIL_CHIP =
  'absolute top-3 left-3 z-2 h-7 max-w-[calc(100%-24px-var(--arrows-room,0px))] md:top-4 md:left-4 md:max-w-[calc(100%-32px-var(--arrows-room,0px))]';

/** The title over the facts: bottom left, 16px in on a phone, 20 from md */
export const DETAIL_TEXT =
  'absolute inset-x-4 bottom-4 z-2 flex flex-col items-start gap-2 md:inset-x-5 md:bottom-5';

/** The title's box, as tall as the logo: the shows' titles cross-fade in it */
export const DETAIL_TITLE = 'relative block h-12 w-full';

/** The title written, when the show has no logo */
export const DETAIL_TITLE_TEXT = 'text-title-3 text-white';

/** The logo's limit (200 × 48, never past the tile's inset): it sits on its bottom left */
export const DETAIL_LOGO = 'relative block h-12 w-[200px] max-w-full';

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
