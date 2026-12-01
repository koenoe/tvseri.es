'use client';

import type { ReactNode } from 'react';
import { useCallback, useState } from 'react';

import { LIBRARY_POSTER_CIRCLE } from '@/components/ui/button/posterCircleLooks';

import { checkGlyph, heartGlyph } from '@/components/ui/icon/glyphs';
import IconSwap from '@/components/ui/icon/IconSwap';
import { CAPTION_STACK_GAP } from '@/components/ui/tile/caption/captionStyles';
import PosterCaption from '@/components/ui/tile/caption/PosterCaption';
import GridPoster from '@/components/ui/tile/grid/GridPoster';
import { GRID_CELL } from '@/components/ui/tile/grid/tileGrid';
import TileLink from '@/components/ui/tile/TileLink';
import { useListToggle } from '@/lib/marking/toggles';
import showPath from '@/lib/routing/showPath';
import type { SeenShow } from '../../_components/overview/get-started/loadGetStarted';
import { SeenTile } from '../../_components/overview/get-started/SeenGrid';
import { LIBRARY_GRID, TILE_SIZES } from './gridStyles';
import { AddToMine } from './TileOverlays';

export type PopularPick = Readonly<{
  id: number;
  slug: string;
  title: string;
  poster: string;
}>;

const PICK_LINK = `flex flex-col ${CAPTION_STACK_GAP} rounded-10`;

/** Dimmed until the pointer or focus reaches the tile */
const PICK_LINK_DIMMED = `${PICK_LINK} opacity-60 transition-opacity duration-160 group-hover/fp:opacity-100 focus-visible:opacity-100`;

const PICK_CELL = `${GRID_CELL} group/fp relative`;

const SEEN_CELL = `${GRID_CELL} [&>button]:w-full`;

/**
 * A suggested show in the shelf's grid: the poster and its title as one
 * link, the pick's action over the poster's corner
 */
function PickTile({
  action,
  dimmed = false,
  pick,
}: Readonly<{ action: ReactNode; dimmed?: boolean; pick: PopularPick }>) {
  const href = showPath(pick.id, pick.slug);
  return (
    <li className={PICK_CELL}>
      <TileLink className={dimmed ? PICK_LINK_DIMMED : PICK_LINK} href={href}>
        {/* the Library's poster and caption; the cell is no `group/lt`, so
            it doesn't lift */}
        <GridPoster
          eager={false}
          poster={pick.poster}
          sizes={TILE_SIZES}
          title={pick.title}
        />
        <PosterCaption title={pick.title} />
      </TileLink>
      <span className="pointer-events-none absolute inset-x-0 top-0 aspect-2/3 [&>*]:pointer-events-auto">
        {action}
      </span>
    </li>
  );
}

/** An emptied Watchlist's "Popular this week": posters with + */
export function PopularPicks({
  picks,
}: Readonly<{ picks: ReadonlyArray<PopularPick> }>) {
  return (
    <ul className={LIBRARY_GRID}>
      {picks.map((pick) => (
        <PickTile
          action={<AddToMine id={pick.id} title={pick.title} />}
          key={pick.id}
          pick={pick}
        />
      ))}
    </ul>
  );
}

/** One row of the day-0 grid */
const SEEN_PICKS = 5;

/** Day 0's Finished: popular posters to mark as seen (Get started's `SeenTile`), in the shelf's grid */
export function SeenPicks({
  shows,
}: Readonly<{ shows: ReadonlyArray<SeenShow> }>) {
  const [seen, setSeen] = useState<ReadonlySet<number>>(() => new Set());
  const onSeen = useCallback(
    (id: number) => setSeen((was) => new Set([...was, id])),
    [],
  );
  return (
    <ul className={LIBRARY_GRID}>
      {shows.slice(0, SEEN_PICKS).map((show) => {
        const isSeen = seen.has(show.id);
        return (
          <li className={SEEN_CELL} key={show.id}>
            <SeenTile onSeen={onSeen} seen={isSeen} show={show} />
          </li>
        );
      })}
    </ul>
  );
}

/** The heart on a suggested favourite: adds it; a check once it is in */
function AddFavourite({ id, title }: Readonly<{ id: number; title: string }>) {
  const { isOn, toggle } = useListToggle(id, 'favorites');
  const label = isOn
    ? `${title} is in my favourites`
    : `Add ${title} to my favourites`;
  const glyph = isOn ? checkGlyph : heartGlyph;
  return (
    <button
      aria-label={label}
      aria-pressed={isOn}
      className={LIBRARY_POSTER_CIRCLE.off}
      onClick={toggle}
      title={label}
      type="button"
    >
      <IconSwap glyph={glyph} size={16} />
    </button>
  );
}

/**
 * An empty Favourites: shows you finished, each dimmed until the pointer
 * or focus reaches it, with a heart that adds it.
 */
export function FavouritePicks({
  picks,
}: Readonly<{ picks: ReadonlyArray<PopularPick> }>) {
  return (
    <ul className={LIBRARY_GRID}>
      {picks.map((pick) => (
        <PickTile
          action={<AddFavourite id={pick.id} title={pick.title} />}
          dimmed
          key={pick.id}
          pick={pick}
        />
      ))}
    </ul>
  );
}
