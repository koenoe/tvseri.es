'use client';

import type {
  AppWelcome,
  AppWelcomeState,
  AppWelcomeTile,
} from '@tvseri.es/schemas';

import Button from '@/components/ui/button/Button';
import { GHOST_FILL } from '@/components/ui/row/RowGhosts';
import { fill, WELCOME_COPY } from '@/lib/welcome/copy';

import type { Grid } from '../../_lib/useSuggestions';
import type { SearchState } from '../../_lib/useWelcomeSearch';
import WelcomeTile from './WelcomeTile';

const GRID_CLASS =
  'grid grid-cols-3 gap-3 md:grid-cols-4 md:gap-4 lg:grid-cols-6';
const GHOST_KEYS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] as const;

function GhostTiles() {
  return (
    <>
      {GHOST_KEYS.map((key) => (
        <div aria-hidden="true" className="flex flex-col gap-2" key={key}>
          <span className={`aspect-2/3 rounded-12 ${GHOST_FILL}`} />
          <span className={`h-4 w-3/4 rounded-4 ${GHOST_FILL}`} />
        </div>
      ))}
    </>
  );
}

function GhostGrid() {
  return (
    <div aria-hidden="true" className={GRID_CLASS}>
      <GhostTiles />
    </div>
  );
}

function GridMessage({
  action,
  body,
  onAction,
  title,
}: Readonly<{
  action?: string;
  body?: string;
  onAction?: () => void;
  title: string;
}>) {
  return (
    <div className="mx-auto flex max-w-[400px] flex-col items-center gap-2 py-12 text-center">
      <p className="text-body font-medium text-white">{title}</p>
      {body ? <p className="text-body-sm text-white/60">{body}</p> : null}
      {action && onAction ? (
        <div className="pt-2">
          <Button onClick={onAction} size="sm" variant="tonal">
            {action}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

type Props = Readonly<{
  grid: Grid;
  mode: 'watched' | 'watching';
  onMore: () => void;
  onOpen: (tile: AppWelcomeTile) => void;
  onRetryGrid: () => void;
  onRetrySearch: () => void;
  onTap: (tile: AppWelcomeTile) => void;
  query: string;
  search: SearchState;
  states: ReadonlyMap<number, AppWelcomeState>;
  welcome: AppWelcome;
}>;

/**
 * The shared poster grid for Watching and Watched: renders search results when
 * a query is active, otherwise the suggestions list with Show more and empty/
 * error states.
 */
export default function WelcomeGrid({
  grid,
  mode,
  onMore,
  onOpen,
  onRetryGrid,
  onRetrySearch,
  onTap,
  query,
  search,
  states,
  welcome,
}: Props) {
  const trimmed = query.trim();
  if (trimmed) {
    if (search.kind === 'loading' && search.ghosts) {
      return (
        <div className="flex flex-col gap-3">
          <p aria-live="polite" className="text-meta text-white/60">
            {WELCOME_COPY.search.searching}
          </p>
          <GhostGrid />
        </div>
      );
    }
    if (search.kind === 'offline') {
      return (
        <GridMessage
          action={WELCOME_COPY.search.retry}
          body={WELCOME_COPY.search.offlineBody}
          onAction={onRetrySearch}
          title={WELCOME_COPY.search.offline}
        />
      );
    }
    if (search.kind === 'error') {
      return (
        <GridMessage
          action={WELCOME_COPY.search.retry}
          body={WELCOME_COPY.search.errorBody}
          onAction={onRetrySearch}
          title={WELCOME_COPY.search.error}
        />
      );
    }
    if (search.kind === 'results' && search.items.length === 0) {
      return (
        <GridMessage
          body={welcome.grid.noResultsBody}
          title={fill(welcome.grid.noResults, { q: trimmed })}
        />
      );
    }
    const items = search.kind === 'results' ? search.items : grid.items;
    const countLabel =
      search.kind === 'results'
        ? search.items.length === 1
          ? '1 result'
          : fill(WELCOME_COPY.search.results, { n: search.items.length })
        : null;
    return (
      <div className="flex flex-col gap-3">
        {countLabel ? (
          <p
            aria-live="polite"
            className="text-meta text-white/60 tabular-nums"
          >
            {countLabel}
          </p>
        ) : null}
        <div className={GRID_CLASS}>
          {items.map((tile, index) => (
            <WelcomeTile
              eager={index < 6}
              key={tile.seriesId}
              mode={mode}
              onOpen={onOpen}
              onTap={onTap}
              state={states.get(tile.seriesId) ?? tile.state}
              tile={tile}
            />
          ))}
        </div>
      </div>
    );
  }

  if (grid.status === 'loading' && grid.items.length === 0) {
    return <GhostGrid />;
  }
  if (grid.status === 'error' && grid.items.length === 0) {
    return (
      <GridMessage
        action={WELCOME_COPY.search.retry}
        onAction={onRetryGrid}
        title={WELCOME_COPY.search.suggestionsFailed}
      />
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <div className={GRID_CLASS}>
        {grid.items.map((tile, index) => (
          <WelcomeTile
            eager={index < 6}
            key={tile.seriesId}
            mode={mode}
            onOpen={onOpen}
            onTap={onTap}
            state={states.get(tile.seriesId) ?? tile.state}
            tile={tile}
          />
        ))}
        {grid.status === 'more' ? <GhostTiles /> : null}
      </div>
      <div className="flex justify-center">
        {grid.nextPage ? (
          <Button
            onClick={onMore}
            pending={grid.status === 'more'}
            variant="tonal"
          >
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
