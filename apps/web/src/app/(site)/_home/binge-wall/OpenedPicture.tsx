import type { BingePick, BingeWallKey } from '@tvseri.es/schemas';
import { type KeyboardEvent, useState } from 'react';

import CircleButton from '@/components/ui/button/CircleButton';
import {
  clockGlyph,
  closeGlyph,
  seasonGlyph,
  tagGlyph,
} from '@/components/ui/icon/glyphs';
import MetaItem from '@/components/ui/meta/MetaItem';
import MetaRow from '@/components/ui/meta/MetaRow';
import { pictureShade } from '@/components/ui/picture/pictureShade';
import TileLink from '@/components/ui/tile/TileLink';
import TitleArt, {
  TitleArtFoot,
  TitleArtShade,
} from '@/components/ui/title/TitleArt';
import { coversLabel, pickLength } from '@/lib/home/bingeWall/words';
import { firstGenre } from '@/lib/home/genres';
import { openLabel } from '@/lib/home/homeCopy';
import showPath from '@/lib/routing/showPath';

import { OPENED, OPENED_CLOSE, OPENED_FLOOR } from './layout';
import NightsPanel from './NightsPanel';
import type { TilePicture } from './openMotion';
import TileStill from './TileStill';
import useOpening from './useOpening';
import WallPictures from './WallPictures';

const FEATURE = { size: 'opened', variant: 'feature' } as const;

const SIZES = {
  backdrop: '(min-width: 1280px) 1216px, (min-width: 40rem) 100vw, 640px',
  poster: '(min-width: 40rem) 604px, 100vw',
} as const;

export type Opened = Readonly<{
  pick: BingePick;
  shown: TilePicture;
  tile: HTMLElement;
  /** Counts the openings, so the same tile pressed again opens anew */
  turn: number;
  wall: BingeWallKey;
}>;

/**
 * A picture opened from its tile over the whole wall: the title, what the
 * hours cover, and when you would be done. The whole of it opens the series;
 * Close and the panel's own controls lie over that link. On the way out it is
 * out of reach at once.
 */
export default function OpenedPicture({
  onClose,
  opened: { pick, shown, tile, wall },
  today,
}: Readonly<{ onClose: () => void; opened: Opened; today: string }>) {
  const { covers, minutes, series } = pick;
  const { frame, pictures, present, shade, toTile } = useOpening(tile);
  const [isLoaded, setLoaded] = useState(false);
  const loaded = () => setLoaded(true);

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      onClose();
    }
  };
  const colours = pictureShade(series.backdropColor);
  const href = showPath(series.id, series.slug);
  const open = openLabel(series.title);
  const leaving = !present;
  const isTileOver = !isLoaded || (leaving && toTile);
  return (
    <div
      aria-label={series.title}
      className={OPENED}
      inert={leaving}
      onKeyDown={onKeyDown}
      ref={frame}
      role="group"
      style={colours}
    >
      <span
        aria-hidden="true"
        className="absolute inset-0 isolate"
        ref={pictures}
      >
        <WallPictures
          className="origin-top-left"
          onLoad={loaded}
          series={series}
          sizes={SIZES}
        />
        <TileStill isOver={isTileOver} picture={shown} />
      </span>
      <span aria-hidden="true" className="absolute inset-0" ref={shade}>
        <span className={OPENED_FLOOR} />
        <TitleArtShade {...FEATURE} />
      </span>
      <CircleButton
        className={OPENED_CLOSE}
        data-opened-words=""
        icon={closeGlyph}
        label="Close"
        onClick={onClose}
        size={44}
        tone="glass"
      />
      <TileLink
        aria-label={open}
        backdrop={series.backdropImage}
        className="absolute inset-0 z-1 rounded-10 focus-visible:-outline-offset-2"
        href={href}
        prefetchOn="intent"
      />
      <TitleArtFoot {...FEATURE} as="div" passThrough>
        <div
          className="flex w-full flex-col items-center gap-3 sm:items-start"
          data-opened-words=""
        >
          <TitleArt
            {...FEATURE}
            src={series.titleTreatmentImage}
            title={series.title}
          />
          <MetaRow
            className="w-full justify-center text-white/80 sm:justify-start"
            fit="drop"
          >
            <MetaItem icon={clockGlyph}>{pickLength(minutes)}</MetaItem>
            <MetaItem icon={seasonGlyph}>{coversLabel(covers)}</MetaItem>
            <MetaItem icon={tagGlyph}>{firstGenre(series)}</MetaItem>
          </MetaRow>
        </div>
        <NightsPanel pick={pick} today={today} wall={wall} />
      </TitleArtFoot>
    </div>
  );
}
