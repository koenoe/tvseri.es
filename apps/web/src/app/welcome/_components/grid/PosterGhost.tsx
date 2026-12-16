import type { WelcomeList } from '@tvseri.es/schemas';
import { PULSE, TextLine } from '@/components/ui/ghost/ghosts';
import { GHOST_FILL } from '@/components/ui/row/RowGhosts';
import cn from '@/lib/cn';

import { WELCOME_POSTER_GRID } from '../layout';
import { POSTER_SLOT_INDICES, posterSlotClass } from '../viewportFit';

const POSTER = cn('block aspect-2/3 rounded-12', GHOST_FILL);
const APPEND_KEYS = [0, 1, 2, 3, 4, 5] as const;

/**
 * One poster tile still to come (`WelcomeTile`): the poster, and the
 * caption's lines in their own type, the title's and (`subline`) the
 * service's or year's under it
 */
export function PosterTileGhost({
  className,
  subline,
}: Readonly<{ className?: string; subline: boolean }>) {
  const tileClass = cn('flex flex-col gap-2', className);
  return (
    <div
      aria-hidden="true"
      className={tileClass}
      data-placeholder="welcome-tile"
    >
      <span className={POSTER} />
      <div className="flex min-w-0 flex-col gap-0.5">
        <TextLine className="text-tile-title" width="w-3/4" />
        {subline ? <TextLine className="text-meta" width="w-1/2" /> : null}
      </div>
    </div>
  );
}

/** The tiles a next page brings, at the end of the grid */
export function PosterGhostTiles({ subline }: Readonly<{ subline: boolean }>) {
  return APPEND_KEYS.map((key) => (
    <PosterTileGhost key={key} subline={subline} />
  ));
}

/**
 * Which tiles carry a second line (`AppWelcomeTile.subline`), by where they
 * come from (`lib/welcome/suggestions.ts`): a search result its year; a
 * service's catalogue the service, so On your services and Watching, whose
 * suggestions start on the member's services (picked the step before);
 * TMDB's own lists (Top rated, Trending) none. The ghosts draw the line
 * where the tiles will.
 */
const SUBLINE: Readonly<Record<'search' | WelcomeList, boolean>> = {
  'on-your-services': true,
  search: true,
  'top-rated': false,
  trending: false,
  watching: true,
};

export const posterSubline = (source: 'search' | WelcomeList): boolean =>
  SUBLINE[source];

/**
 * The grid before its first page, as many tiles as the viewport fits.
 * `pulse` where it stands alone; the page's skeleton pulses as one.
 */
export function PosterGhostGrid({
  pulse = false,
  subline,
}: Readonly<{ pulse?: boolean; subline: boolean }>) {
  const gridClass = cn(WELCOME_POSTER_GRID, pulse && PULSE);
  return (
    <div
      aria-hidden="true"
      className={gridClass}
      data-placeholder="welcome-grid"
    >
      {POSTER_SLOT_INDICES.map((key) => (
        <PosterTileGhost
          className={posterSlotClass(key)}
          key={key}
          subline={subline}
        />
      ))}
    </div>
  );
}
