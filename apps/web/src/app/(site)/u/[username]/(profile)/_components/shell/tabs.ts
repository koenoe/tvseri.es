import { FILL_BEFORE } from '@/components/motion/fillBefore';
import type { GlideBox } from '@/components/motion/glide';
import {
  calendarDaysGlyph,
  historyGlyph,
  libraryGlyph,
  overviewGlyph,
  statsGlyph,
  usersGlyph,
} from '@/components/ui/icon/glyphs';
import type { Glyph, ToggleGlyph } from '@/components/ui/icon/types';
import type { ProfileSegment } from '@/lib/routing/profilePath';

/**
 * Desktop: pills in a row, the 16px icon beside the label (its side 2px
 * closer). Phone: 50px tall tabs that share the bar, never scrolling: the
 * open one shows its icon and label (`TAB_OPEN`), the others only an icon
 * (`TAB_SHUT`). The open tab's fill is its `::before`, so it can glide to
 * the next tab without moving the words.
 */
export const TAB = `${FILL_BEFORE} flex shrink-0 items-center justify-center whitespace-nowrap font-medium transition-colors md:gap-2 md:rounded-8 md:pr-4 md:pl-3.5 md:py-1.5 md:text-body-sm max-md:h-[50px] max-md:rounded-10`;

/**
 * The phone's tab parts by state. The open tab takes the room the others
 * leave; it grows no wider than the row minus five shut tabs at their 40px
 * floor (`100cqw - 200px`, the row is the container), so a shut tab gives
 * up its width (46px down to 40) before the label is cut, and the label
 * truncates only after that. Where even a few letters won't fit (a row
 * under 272px: a 320 screen) the label leaves the screen, kept for
 * assistive tech. A shut tab's label is visually hidden, so every tab keeps
 * its name; it fades in when its tab opens (no fade when it closes).
 */
const OPEN = {
  icon: 'max-md:size-[18px] max-md:shrink-0 max-md:[stroke-width:1.8]',
  label:
    'max-md:min-w-0 max-md:truncate max-md:text-[13px] max-md:leading-4 max-md:font-semibold max-md:transition-opacity max-md:duration-200 max-md:delay-80 max-md:ease-out max-md:@max-[17rem]:sr-only',
  tab: 'max-md:grow max-md:max-w-[calc(100cqw-200px)] max-md:gap-[7px] max-md:px-3',
} as const;

const SHUT = {
  icon: 'max-md:size-5 max-md:shrink-0 max-md:[stroke-width:1.8]',
  label: 'max-md:sr-only max-md:opacity-0',
  tab: 'max-md:shrink max-md:basis-[46px] max-md:min-w-10',
} as const;

/** The classes of a tab's box, icon and label, open or not (desktop: the same pill either way) */
export const tabParts = (open: boolean) => (open ? OPEN : SHUT);

export type ProfileTab = Readonly<{
  label: string;
  glyph: Glyph | ToggleGlyph;
  /** Path under `/u/{username}` ('' = the overview); Stats links to a year */
  segment: ProfileSegment | 'stats';
}>;

/**
 * The tab bar: Overview · Calendar · Library · History · Circle · Stats, on
 * every profile, day 0 included (no dead ends: an empty page says how it
 * fills)
 */
export const PROFILE_TABS: ReadonlyArray<ProfileTab> = [
  { glyph: overviewGlyph, label: 'Overview', segment: '' },
  { glyph: calendarDaysGlyph, label: 'Calendar', segment: 'calendar' },
  { glyph: libraryGlyph, label: 'Library', segment: 'library' },
  { glyph: historyGlyph, label: 'History', segment: 'history' },
  { glyph: usersGlyph, label: 'Circle', segment: 'circle' },
  { glyph: statsGlyph, label: 'Stats', segment: 'stats' },
];

/**
 * A phone tab's icon when the row reflows (a tab opens, another closes):
 * it starts where it was drawn, at its old size (18px open, 20px shut),
 * and settles in its new place. Scaled from its left edge, the way the
 * fill's glide is, so `boxAt` says where it is drawn mid-slide.
 */
export function iconSlide(from: GlideBox, to: GlideBox): Keyframe[] {
  const scale = to.width > 0 ? from.width / to.width : 1;
  return [
    {
      transform: `translateX(${from.left - to.left}px) scale(${scale})`,
      transformOrigin: 'left center',
    },
    { transform: 'none', transformOrigin: 'left center' },
  ];
}
