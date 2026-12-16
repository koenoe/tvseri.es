'use client';

import type { AppWelcome, AppWelcomeTile } from '@tvseri.es/schemas';
import type { Grid } from '@/app/welcome/_lib/gridPages';
import Button from '@/components/ui/button/Button';
import { welcomePosterGrid } from '../layout';
import GridMessage from './GridMessage';
import { PosterGhostGrid, PosterGhostTiles } from './PosterGhost';
import TileGrid, { type TileProps } from './TileGrid';

/**
 * The grid with no query: the suggestions (ghosts until the first page,
 * ghost tiles under them while the next one loads), Show more while there
 * is a page to come, then the line that ends them
 */
export default function Suggestions({
  grid,
  items,
  onMore,
  onRetry,
  subline,
  tiles,
  welcome,
}: Readonly<{
  grid: Grid;
  /** The grid's tiles the step shows (`WelcomeGrid`) */
  items: ReadonlyArray<AppWelcomeTile>;
  onMore: () => void;
  onRetry: () => void;
  /** The ghosts draw a subline (`posterSubline`) */
  subline: boolean;
  tiles: TileProps;
  welcome: AppWelcome;
}>) {
  if (grid.status === 'loading' && grid.items.length === 0) {
    return <PosterGhostGrid pulse subline={subline} />;
  }
  if (grid.status === 'error' && grid.items.length === 0) {
    return (
      <GridMessage
        action={welcome.search.retry}
        onAction={onRetry}
        title={welcome.search.suggestionsFailed}
      />
    );
  }
  const loadingMore = grid.status === 'more';
  const className = welcomePosterGrid(items.length, grid.nextPage !== null);
  return (
    <div className="flex flex-col gap-10">
      <TileGrid className={className} items={items} {...tiles}>
        {loadingMore ? <PosterGhostTiles subline={subline} /> : null}
      </TileGrid>
      <div className="flex justify-center">
        {grid.nextPage ? (
          <Button onClick={onMore} pending={loadingMore} variant="tonal">
            {welcome.grid.showMore}
          </Button>
        ) : grid.status === 'ready' && grid.items.length > 0 ? (
          <p className="text-center text-body-sm text-white/60">
            {welcome.grid.end}
          </p>
        ) : null}
      </div>
    </div>
  );
}
