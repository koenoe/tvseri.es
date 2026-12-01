'use client';

import { type CSSProperties, memo } from 'react';
import CrossFade from '@/components/motion/CrossFade';
import { LATE_FADE } from '@/components/motion/lateFade';
import { CARD_SURFACE } from '@/components/ui/card/cardStyles';
import {
  calendarGlyph,
  variantFilmStripGlyph,
} from '@/components/ui/icon/glyphs';
import MetaItem from '@/components/ui/meta/MetaItem';
import MetaRow from '@/components/ui/meta/MetaRow';
import TileLink from '@/components/ui/tile/TileLink';
import WatchedLabel from '@/components/ui/tile/WatchedLabel';
import cn from '@/lib/cn';
import { useIsWatched } from '@/lib/marking/useWatched';
import showPath from '@/lib/routing/showPath';

import { cardTitles, type Script, type TitleCard } from '../_data/language';

/** The other title, in its place under the title */
const OTHER_LINE = 'mt-1 block truncate text-meta text-white/60 md:mt-2';

/** The Watched label's corner (it arrives after the first paint: fades in) */
/** The card's own padding and height; its radius is the card's 16 on a phone too */
const WALL_CARD = cn(
  'relative flex h-full min-h-33 flex-col overflow-hidden px-4 pt-5 pb-3.5 transition-colors duration-200 hover:bg-white/8 md:min-h-48 md:px-6 md:pt-7 md:pb-5',
  CARD_SURFACE,
);
const LABEL_CORNER = cn('absolute top-4 right-4', LATE_FADE);

type Props = Readonly<{
  card: TitleCard;
  /** the landing's language (TMDB's code; `cardTitles` makes the `lang`s) */
  lang: string;
  script: Script;
}>;

/**
 * A card of the title wall: the
 * coloured top rule, the title in the chosen script (title-2, two lines at
 * most), the other title below (always), then
 * year · Animation/Live action (the phone keeps the year). A script switch
 * cross-fades the two titles in place, as one.
 */
function TitleWallCard({ card, lang, script }: Props) {
  const watched = useIsWatched(card.id);
  const titles = cardTitles(card, script, lang);
  // both lines swap as one (one fade per card); a card whose titles read the
  // same in both scripts stays still
  const swapKey = `${titles.title}\n${titles.other}`;
  const rule: CSSProperties = { background: card.color };
  const href = showPath(card.id, card.slug);
  return (
    <li>
      <TileLink className={WALL_CARD} data-slot="wall-card" href={href}>
        <span
          aria-hidden
          className="absolute inset-x-0 top-0 h-1"
          style={rule}
        />
        <CrossFade swapKey={swapKey}>
          <span
            className="line-clamp-2 text-title-2 text-white"
            lang={titles.lang}
          >
            {titles.title}
          </span>
          <span className={OTHER_LINE} lang={titles.otherLang}>
            {titles.other}
          </span>
        </CrossFade>
        {/* a narrow card drops the kind whole rather than cut it */}
        <div className="mt-auto pt-3 md:pt-4">
          <MetaRow fit="drop">
            <MetaItem icon={calendarGlyph}>{card.year}</MetaItem>
            <MetaItem className="max-md:hidden" icon={variantFilmStripGlyph}>
              {card.kind}
            </MetaItem>
          </MetaRow>
        </div>
        {watched ? (
          <span className={LABEL_CORNER}>
            <WatchedLabel />
          </span>
        ) : null}
      </TileLink>
    </li>
  );
}

const MemoTitleWallCard = memo(TitleWallCard);
MemoTitleWallCard.displayName = 'TitleWallCard';

export default MemoTitleWallCard;
