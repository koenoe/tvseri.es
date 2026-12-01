'use client';

import type { ReactNode } from 'react';

import GridPoster from '@/components/ui/tile/grid/GridPoster';
import { useLibrarySelect } from '@/lib/marking/hooks';
import { shelfShowsHearts, type TileView } from '@/lib/profile/tileView';
import { HeartBadge, ProgressLine } from './TileOverlays';
import { useTileContext } from './tileContext';

/**
 * A dark corner under the owner's ⋯ so it reads on a light poster; it shows
 * when the ⋯ does
 */
const MENU_SHADE =
  'pointer-events-none absolute top-0 right-0 size-20 rounded-tr-[var(--tile-radius,12px)] bg-radial-[at_100%_0%] from-[rgb(15_20_20/0.7)] to-transparent to-70% opacity-0 transition-opacity duration-160 group-focus-within/lt:opacity-100 group-hover/lt:opacity-100 [@media(hover:none)]:opacity-100';

/**
 * The owner's heart, as the library ids have it once loaded (a Remote's F
 * or a bulk Favourite moves it at once); the served one until then. Its own
 * component, so a toggle re-renders the badge alone.
 */
function OwnerHeart({ id, served }: Readonly<{ id: number; served: boolean }>) {
  const favourite = useLibrarySelect(
    (ids) => ids.favorites.includes(id),
    served,
  );
  return favourite ? <HeartBadge /> : null;
}

/** The poster with what sits on it */
export function Poster({
  children,
  eager,
  sizes,
  tile,
}: Readonly<{
  children?: ReactNode;
  /** The first ten posters load at once, the rest when near */
  eager: boolean;
  sizes: string;
  tile: TileView;
}>) {
  // a visitor's tiles carry the relation pill instead
  const { owner, shelf } = useTileContext();
  return (
    <GridPoster
      eager={eager}
      poster={tile.posterImage}
      sizes={sizes}
      title={tile.title}
    >
      {tile.line ? (
        <ProgressLine aired={tile.line.aired} watched={tile.line.watched} />
      ) : null}
      {owner && shelfShowsHearts(shelf) ? (
        <OwnerHeart id={tile.id} served={tile.heart} />
      ) : null}
      {owner ? <span aria-hidden="true" className={MENU_SHADE} /> : null}
      {children}
    </GridPoster>
  );
}
