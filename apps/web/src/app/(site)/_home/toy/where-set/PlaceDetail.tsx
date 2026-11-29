'use client';

import { type ReactNode, useId } from 'react';

import CrossFade from '@/components/motion/CrossFade';
import {
  TEXT_ARRIVAL_VARIANTS,
  textArrival,
} from '@/components/motion/textArrival';
import GlassPill from '@/components/ui/glass/GlassPill';
import { pinGlyph } from '@/components/ui/icon/glyphs';
import { PICTURE_LAYER } from '@/components/ui/picture/pictureSurface';
import TileLink from '@/components/ui/tile/TileLink';
import {
  PICTURE_ZOOM,
  PICTURE_ZOOM_GROUP,
} from '@/components/ui/tile/tileHover';
import { TitleArtFoot } from '@/components/ui/title/TitleArt';
import cn from '@/lib/cn';

import {
  ARROWS_ROOM,
  DETAIL,
  DETAIL_BACKING,
  DETAIL_CHIP,
  DETAIL_FRAME,
  DETAIL_TITLE,
} from './layout';
import ShowArrows from './ShowArrows';
import type { MapPlace } from './types';

type Show = MapPlace['shows'][number];

const FRAME = cn(PICTURE_ZOOM_GROUP, DETAIL_FRAME);

/** A dark chip on the picture, not the glass's light tint */
const CHIP = cn(DETAIL_CHIP, DETAIL_BACKING, 'text-white');

const ZOOM = cn('absolute inset-0', PICTURE_ZOOM);

/**
 * The chip, title and facts over the picture: presses pass through to the
 * link under them, and screen readers get them from the link (its name and
 * description), not twice
 */
const WORDS = 'pointer-events-none absolute inset-0';

/** A layer of the image that cross-fades in when its show is up */
const fade = (on: boolean) =>
  cn(
    'absolute inset-0 opacity-0 transition-opacity duration-300 ease-[ease]',
    on && 'opacity-100',
  );

/** The warm shows' backdrops (the current one shown), each under its shade, clipped once */
function TileArt({
  images,
  shown,
  warm,
}: Readonly<{
  images: ReadonlyArray<ReactNode>;
  shown: number;
  warm: ReadonlySet<number>;
}>) {
  return (
    <span aria-hidden="true" className={PICTURE_LAYER}>
      <span className={ZOOM}>
        {images.map((image, index) => {
          const classes = fade(index === shown);
          return warm.has(index) ? (
            <span className={classes} key={index}>
              {image}
            </span>
          ) : null;
        })}
      </span>
    </span>
  );
}

/**
 * The place's show as one tile, one link to the show: its backdrop with
 * "Set in {place}" on the top left, its logo (or written title) and facts
 * on the bottom left and, when the place has more shows (three at most),
 * the rows' arrows on the bottom right (`ShowArrows`), beside the link,
 * never in it. The backdrops cross-fade over 300ms; the logo and the facts
 * arrive just behind (`textArrival`). The new title is announced.
 */
export default function PlaceDetail({
  images,
  metas,
  onSelect,
  onWarm,
  place,
  step,
  titles,
  warm,
}: Readonly<{
  images: ReadonlyArray<ReactNode>;
  metas: ReadonlyArray<ReactNode>;
  /** an arrow is pressed: show the place's show at that step */
  onSelect: (step: number) => void;
  /** an arrow is hovered or focused: load that step's picture */
  onWarm: (step: number) => void;
  place: MapPlace;
  step: number;
  titles: ReadonlyArray<ReactNode>;
  warm: ReadonlySet<number>;
}>) {
  const factsId = useId();
  const linkId = useId();
  const show: Show | undefined = place.shows[step] ?? place.shows[0];
  if (!show) {
    return null;
  }
  const count = place.shows.length;
  const many = count > 1;
  const room = many ? ARROWS_ROOM : undefined;
  const name = `${show.title}, set in ${place.name}`;
  const setIn = `Set in ${place.name}`;

  return (
    <div className={DETAIL} style={room}>
      <TileLink
        aria-describedby={factsId}
        aria-label={name}
        className={FRAME}
        href={show.href}
        id={linkId}
      >
        <TileArt images={images} shown={show.image} warm={warm} />
      </TileLink>
      {/* the words lie over the link, not in it: an empty link under the
          arrows, as on every card with controls on it */}
      <div aria-hidden="true" className={WORDS}>
        <GlassPill className={CHIP} glyph={pinGlyph}>
          {setIn}
        </GlassPill>
        <TitleArtFoot variant="card">
          <span className={DETAIL_TITLE}>
            {titles.map((title, index) => {
              const classes = cn(
                'absolute inset-0 flex items-end',
                textArrival(index === show.image),
              );
              return warm.has(index) ? (
                <span aria-hidden="true" className={classes} key={index}>
                  {title}
                </span>
              ) : null;
            })}
          </span>
          <span className="block w-full" id={factsId}>
            <CrossFade swapKey={show.image} variants={TEXT_ARRIVAL_VARIANTS}>
              {metas[show.image]}
            </CrossFade>
          </span>
        </TitleArtFoot>
      </div>
      {many ? (
        <ShowArrows
          controls={linkId}
          count={count}
          onSelect={onSelect}
          onWarm={onWarm}
          place={place.name}
          step={step}
        />
      ) : null}
      <span aria-live="polite" className="sr-only">
        {show.title}
      </span>
    </div>
  );
}
