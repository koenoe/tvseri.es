import type { ReactNode } from 'react';

import PosterArt from '@/components/ui/tile/PosterArt';
import { TILE_SHADOW_DEEP } from '@/components/ui/tile/tileShadow';
import cn from '@/lib/cn';

import { POSTER_VARS } from './tileGrid';

const LIFT = cn(
  'relative block transition-transform duration-160 ease-[cubic-bezier(.2,.8,.2,1)] group-hover/lt:-translate-y-0.5',
  TILE_SHADOW_DEEP,
);

/**
 * A grid tile's poster with what sits on it (`children`: a progress line,
 * a Watched label, a heart): it lifts 2px with its tile's hover
 * (`group/lt`, `GRID_TILE`).
 */
export default function GridPoster({
  children,
  eager,
  overlay,
  poster,
  sizes,
  title,
}: Readonly<{
  children?: ReactNode;
  /** The first ten posters load at once, the rest when near */
  eager: boolean;
  /** PosterArt's own overlay slot (the Watched label's corner) */
  overlay?: ReactNode;
  poster: string | null | undefined;
  sizes: string;
  title: string;
}>) {
  return (
    <span className={LIFT} style={POSTER_VARS}>
      <PosterArt
        loading={eager ? 'eager' : 'lazy'}
        overlay={overlay}
        poster={poster}
        sizes={sizes}
        title={title}
      />
      {children}
    </span>
  );
}
