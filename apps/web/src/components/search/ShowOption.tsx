import Image from 'next/image';
import { calendarGlyph } from '@/components/ui/icon/glyphs';
import CaptionFacts from '@/components/ui/tile/caption/CaptionFacts';
import PosterCaption from '@/components/ui/tile/caption/PosterCaption';
import WatchedOverlay from '@/components/ui/tile/WatchedOverlay';
import cn from '@/lib/cn';

import EnterChip from './EnterChip';
import OptionLink, { type OptionProps } from './OptionLink';
import { HOVER_RING, MARKED_RING, OPTION_PRESS } from './optionStyles';
import { SHOW } from './resultLayout';

const POSTER_SIZES = '(min-width: 768px) 144px, 33vw';

/** A show: the clean poster, its title and year (the poster grid). */
export default function ShowOption({ cell, marked, onChoose }: OptionProps) {
  const classes = cn('group', SHOW.tile, OPTION_PRESS);
  const facts = [{ glyph: calendarGlyph, text: cell.year ?? '' }];
  const posterClasses = cn(
    SHOW.poster,
    'bg-black/5 transition-shadow duration-120',
    marked ? MARKED_RING : HOVER_RING,
  );

  return (
    <OptionLink
      cell={cell}
      className={classes}
      marked={marked}
      onChoose={onChoose}
    >
      <span className={posterClasses}>
        <Image
          alt=""
          className="image-outline rounded-10 object-cover"
          fill
          loading="eager"
          sizes={POSTER_SIZES}
          src={cell.image}
        />
        {/* the viewer's Watched label: from the library ids after hydration, so a result stays the same for everyone */}
        <span className="absolute top-1.5 left-1.5 z-2">
          {cell.kind === 'show' ? <WatchedOverlay id={cell.id} /> : null}
        </span>
        {/* 6px in from the poster's 10px corner: the chip's 4 is concentric */}
        {marked ? (
          <EnterChip className="absolute top-1.5 right-1.5" overImage />
        ) : null}
      </span>
      <PosterCaption title={cell.name} tone="sheet" tooltip={cell.name}>
        <CaptionFacts facts={facts} tone="sheet" />
      </PosterCaption>
    </OptionLink>
  );
}
