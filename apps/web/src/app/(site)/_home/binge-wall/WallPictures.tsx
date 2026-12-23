import type { BingeSeries } from '@tvseri.es/schemas';
import Image from 'next/image';
import { useState } from 'react';

import cn from '@/lib/cn';
import type { PictureSizes } from '@/lib/home/bingeWall/places';

import { BACKDROP, PICTURE_FLOOR, POSTER } from './layout';

/**
 * A series' poster and backdrop: the shape of the tile or card they're on (a
 * size container) draws one, whole across, and only that one loads
 * (`wall.module.css`). A poster that fails to load leaves it to the backdrop.
 */
export default function WallPictures({
  className,
  onLoad,
  series,
  sizes,
}: Readonly<{
  className?: string;
  /** The one drawn has loaded, and decoded */
  onLoad?: () => void;
  series: BingeSeries;
  sizes: PictureSizes;
}>) {
  const [isPosterLost, setPosterLost] = useState(false);
  const losePoster = () => setPosterLost(true);
  const posterBox = cn(POSTER, className);
  const backdropBox = cn(BACKDROP, className);
  return (
    <>
      {series.posterImage && !isPosterLost ? (
        <span className={posterBox} data-picture="poster">
          <Image
            alt=""
            className="object-cover"
            fill
            onError={losePoster}
            onLoad={onLoad}
            sizes={sizes.poster}
            src={series.posterImage}
          />
        </span>
      ) : null}
      <span className={backdropBox} data-picture="backdrop">
        <Image
          alt=""
          className="object-cover"
          fill
          onLoad={onLoad}
          sizes={sizes.backdrop}
          src={series.backdropImage}
        />
      </span>
      <span className={PICTURE_FLOOR} />
    </>
  );
}
