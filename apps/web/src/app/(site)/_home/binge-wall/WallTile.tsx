import type { BingePick } from '@tvseri.es/schemas';
import Image from 'next/image';
import type { MouseEvent } from 'react';

import {
  bookmarkGlyph,
  clockGlyph,
  seasonGlyph,
} from '@/components/ui/icon/glyphs';
import MetaItem from '@/components/ui/meta/MetaItem';
import MetaRow from '@/components/ui/meta/MetaRow';
import { pictureShade } from '@/components/ui/picture/pictureShade';
import { PICTURE_LAYER } from '@/components/ui/picture/pictureSurface';
import {
  PICTURE_ZOOM,
  PICTURE_ZOOM_GROUP,
} from '@/components/ui/tile/tileHover';
import TitleArt, {
  TitleArtFoot,
  TitleArtShade,
} from '@/components/ui/title/TitleArt';
import { titleArt } from '@/components/ui/title/titleArtSpec';
import cn from '@/lib/cn';
import type { TilePlace } from '@/lib/home/bingeWall/places';
import { coversLabel, pickLabel, pickLength } from '@/lib/home/bingeWall/words';

import { WALL_TILE, WALL_WORDS } from './layout';
import { useSaved } from './savedState';

export type OpenPick = (pick: BingePick, tile: HTMLElement) => void;

const CARD = { variant: 'card' } as const;
const PICTURE = cn(titleArt(CARD).backdrop, PICTURE_ZOOM);
const TILE = cn(WALL_TILE, 'image-rim bg-art-shade');
/** A 320 screen has pictures 88px wide: "6h 32m" may use some of the inset */
const FACTS =
  'w-full text-white/80 max-[374px]:w-[calc(100%+12px)] max-[374px]:max-w-none';
/** The tile clips, so the focus ring is drawn inside it */
const PRESS = cn(
  PICTURE_ZOOM_GROUP,
  'absolute inset-0 size-full cursor-pointer rounded-10 text-left focus-visible:-outline-offset-2',
);

/**
 * One picture on the wall, a Card (`titleArtSpec.ts`) as big as its time: the
 * hours first, so what they cover drops whole where the picture is narrow.
 */
export default function WallTile({
  onOpen,
  pick,
  place,
}: Readonly<{ onOpen: OpenPick; pick: BingePick; place: TilePlace }>) {
  const { covers, minutes, series } = pick;
  const saved = useSaved(pick);
  const style = { ...place.style, ...pictureShade(series.backdropColor) };
  const label = pickLabel(series.title, {
    covers,
    minutes,
    own: saved ? 'watchlist' : null,
  });
  const lengthGlyph = saved ? bookmarkGlyph : clockGlyph;
  const open = (event: MouseEvent<HTMLButtonElement>) =>
    onOpen(pick, event.currentTarget);
  return (
    <li className={TILE} style={style}>
      <button aria-label={label} className={PRESS} onClick={open} type="button">
        <span aria-hidden="true" className={PICTURE_LAYER}>
          <Image
            alt=""
            className={PICTURE}
            fill
            sizes={place.sizes}
            src={series.backdropImage}
          />
          <TitleArtShade {...CARD} />
        </span>
        <span aria-hidden="true" className={WALL_WORDS}>
          <TitleArtFoot {...CARD}>
            <TitleArt
              {...CARD}
              src={series.titleTreatmentImage}
              title={series.title}
            />
            <MetaRow className={FACTS} fit="drop">
              <MetaItem active={saved} icon={lengthGlyph}>
                {pickLength(minutes)}
              </MetaItem>
              <MetaItem icon={seasonGlyph}>{coversLabel(covers)}</MetaItem>
            </MetaRow>
          </TitleArtFoot>
        </span>
      </button>
    </li>
  );
}
