'use client';

import type { AppWelcome, AppWelcomeTile } from '@tvseri.es/schemas';

import type { SearchState } from '../../_lib/useWelcomeSearch';
import { WELCOME_POSTER_GRID, welcomePosterGrid } from '../layout';
import GridMessage from './GridMessage';
import { PosterGhostGrid } from './PosterGhost';
import TileGrid, { type TileProps } from './TileGrid';

/**
 * The grid while a query is on: ghosts while it searches, what went wrong,
 * no results, or the results (the suggestions stay until the ghosts show)
 */
export default function SearchResults({
  noResults,
  onRetry,
  search,
  subline,
  suggestions,
  tiles,
  welcome,
}: Readonly<{
  /** "No series called “…”", as the status line says it */
  noResults: string;
  onRetry: () => void;
  search: SearchState;
  /** The ghosts draw a subline (`posterSubline`) */
  subline: boolean;
  suggestions: ReadonlyArray<AppWelcomeTile>;
  tiles: TileProps;
  welcome: AppWelcome;
}>) {
  if (search.kind === 'loading' && search.ghosts) {
    return <PosterGhostGrid pulse subline={subline} />;
  }
  if (search.kind === 'offline' || search.kind === 'error') {
    const offline = search.kind === 'offline';
    return (
      <GridMessage
        action={welcome.search.retry}
        body={offline ? welcome.search.offlineBody : welcome.search.errorBody}
        onAction={onRetry}
        title={offline ? welcome.search.offline : welcome.search.error}
      />
    );
  }
  const items = search.kind === 'results' ? search.items : suggestions;
  if (items.length === 0 && search.kind === 'results') {
    return <GridMessage body={welcome.grid.noResultsBody} title={noResults} />;
  }
  // Results start at the left, under their count, however few they are
  const className =
    search.kind === 'results'
      ? WELCOME_POSTER_GRID
      : welcomePosterGrid(items.length);
  return <TileGrid className={className} items={items} {...tiles} />;
}
