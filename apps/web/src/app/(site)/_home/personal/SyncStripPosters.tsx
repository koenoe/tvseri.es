'use client';

import { useState } from 'react';

import FallbackImage from '@/components/ui/picture/FallbackImage';
import cn from '@/lib/cn';

import styles from './syncStrip.module.css';

export type SyncStripPoster = Readonly<{
  poster: string | null;
  seriesId: number;
}>;

/** 32×48, ringed in the pass's ground so each one reads over the one under it */
const POSTER = cn(
  'block h-12 w-8 shrink-0 rounded-[5px] bg-black object-cover',
  'shadow-[0_0_0_1.5px_var(--pass-ground),0_6px_12px_-6px_rgb(0_0_0/0.8)]',
  'not-first:-ml-2.5',
  // a small phone shows fewer, so the count beside them stays whole
  'max-[359px]:nth-[n+3]:hidden max-[389px]:nth-[n+4]:hidden',
);

/**
 * The series the run brought in, newest first, overlapping, the newest on
 * top. What was there when the page drew stays put; a series found since
 * (the poll's refresh) lands (`styles.land`). Decorative: the line beside
 * them says what came in.
 */
export default function SyncStripPosters({
  posters,
}: Readonly<{ posters: ReadonlyArray<SyncStripPoster> }>) {
  // the posters at first paint never land: only the ones the run finds later
  const [drawn] = useState(
    () => new Set(posters.map(({ seriesId }) => seriesId)),
  );
  if (posters.length === 0) {
    return null;
  }
  return (
    <span aria-hidden="true" className="flex h-12 shrink-0 items-center">
      {posters.map(({ poster, seriesId }, index) => {
        const className = cn(
          POSTER,
          'relative',
          !drawn.has(seriesId) && styles.land,
        );
        const style = { zIndex: posters.length - index };
        // Empty, or once it fails: the box alone, never a broken image
        const box = <span className={className} key={seriesId} style={style} />;
        return poster ? (
          <FallbackImage
            alt=""
            className={className}
            fallback={box}
            height={48}
            key={seriesId}
            sizes="32px"
            src={poster}
            style={style}
            width={32}
          />
        ) : (
          box
        );
      })}
    </span>
  );
}
