import type { BingeSeries } from '@tvseri.es/schemas';
import Image from 'next/image';
import { type CSSProperties, useState } from 'react';

import cn from '@/lib/cn';
import type { PictureSizes } from '@/lib/home/bingeWall/places';

import { BACKDROP, PICTURE_FLOOR, POSTER } from './layout';
import type { TilePicture } from './openMotion';

/**
 * A series' poster and backdrop: the shape of the tile or card they're on (a
 * size container) draws one, whole across, and only that one loads
 * (`wall.module.css`). A poster that fails to load leaves it to the backdrop.
 */
export default function WallPictures({
  className,
  from,
  series,
  sizes,
}: Readonly<{
  className?: string;
  /** On the opened card, the tile's picture: over the other, its file under the larger one */
  from?: TilePicture;
  series: BingeSeries;
  sizes: PictureSizes;
}>) {
  const [isPosterLost, setPosterLost] = useState(false);
  const losePoster = () => setPosterLost(true);
  const fromTile: CSSProperties = {
    backgroundImage: from?.still && `url("${from.still}")`,
    zIndex: 1,
  };
  const posterStyle = from?.kind === 'poster' ? fromTile : undefined;
  const backdropStyle = from?.kind === 'backdrop' ? fromTile : undefined;
  const posterBox = cn(POSTER, className);
  const backdropBox = cn(BACKDROP, className);
  return (
    <>
      {series.posterImage && !isPosterLost ? (
        <span className={posterBox} data-picture="poster" style={posterStyle}>
          <Image
            alt=""
            className="object-cover"
            fill
            onError={losePoster}
            sizes={sizes.poster}
            src={series.posterImage}
          />
        </span>
      ) : null}
      <span
        className={backdropBox}
        data-picture="backdrop"
        style={backdropStyle}
      >
        <Image
          alt=""
          className="object-cover"
          fill
          sizes={sizes.backdrop}
          src={series.backdropImage}
        />
      </span>
      <span className={PICTURE_FLOOR} />
    </>
  );
}
