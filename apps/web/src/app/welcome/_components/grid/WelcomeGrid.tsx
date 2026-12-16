'use client';

import type {
  AppWelcome,
  AppWelcomeState,
  AppWelcomeTile,
} from '@tvseri.es/schemas';
import { type ReactNode, useEffect } from 'react';

import Button from '@/components/ui/button/Button';
import { HIT_Y } from '@/components/ui/button/hitArea';
import cn from '@/lib/cn';
import { fill } from '@/lib/welcome/copy';
import {
  type WelcomeStanding,
  welcomeStanding,
  welcomeTileWords,
} from '@/lib/welcome/standing';

import type { Grid } from '../../_lib/useSuggestions';
import { useViewportFit } from '../../_lib/useViewportFit';
import type { SearchState } from '../../_lib/useWelcomeSearch';
import { welcomeGridLine, welcomePosterGrid } from '../layout';
import { posterTargetCount } from '../viewportFit';
import {
  PosterGhostGrid,
  PosterGhostTiles,
  posterSubline,
} from './PosterGhost';
import WelcomeTile from './WelcomeTile';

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
    <div className="mx-auto flex w-full max-w-[400px] flex-col items-center gap-2 py-12 text-center">
      <p className="w-full break-words text-body font-medium text-white">
        {title}
      </p>
      {body ? <p className="text-body-sm text-white/60">{body}</p> : null}
      {action && onAction ? (
        <div className="pt-2">
          <Button
            className={HIT_Y[4]}
            onClick={onAction}
            size="sm"
            variant="tonal"
          >
            {action}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

type GridLine = Readonly<{
  /** Centred over a short set (`welcomeGridLine`) */
  align?: string;
  /** Drawn over the grid; read only otherwise */
  shown: boolean;
  text: string;
}>;

/** What the grid's status line says: searching, the count, or what went wrong */
function gridLine(
  trimmed: string,
  search: SearchState,
  grid: Grid,
  welcome: AppWelcome,
): GridLine {
  if (!trimmed) {
    return grid.status === 'error' && grid.items.length === 0
      ? { shown: false, text: welcome.search.suggestionsFailed }
      : { shown: false, text: '' };
  }
  switch (search.kind) {
    case 'loading':
      return { shown: search.ghosts, text: welcome.search.searching };
    case 'offline':
      return { shown: false, text: welcome.search.offline };
    case 'error':
      return { shown: false, text: welcome.search.error };
    case 'results': {
      const count = search.items.length;
      if (count === 0) {
        return {
          shown: false,
          text: fill(welcome.grid.noResults, { q: trimmed }),
        };
      }
      const text =
        count === 1
          ? welcome.search.result
          : fill(welcome.search.results, { n: count });
      return { align: welcomeGridLine(count), shown: true, text };
    }
    default:
      return { shown: false, text: '' };
  }
}

type Props = Readonly<{
  grid: Grid;
  mode: 'watched' | 'watching';
  onMore: () => void;
  onOpen: (tile: AppWelcomeTile) => void;
  onPreloadCard?: () => void;
  onRetryGrid: () => void;
  onRetrySearch: () => void;
  onTap: (tile: AppWelcomeTile, standing: WelcomeStanding) => void;
  query: string;
  search: SearchState;
  seenHere: ReadonlySet<number>;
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
  onPreloadCard,
  onRetryGrid,
  onRetrySearch,
  onTap,
  query,
  search,
  seenHere,
  states,
  welcome,
}: Props) {
  const trimmed = query.trim();
  const targetCount = useViewportFit(posterTargetCount);
  const wordsOf = (tile: AppWelcomeTile, tileState: AppWelcomeState) =>
    welcomeTileWords(mode, tileState, seenHere.has(tile.seriesId));

  // Watched doesn't suggest what was picked on Watching, so every slot is
  // one to answer; a season stop picked here stays (it counts on Watching),
  // and Watching keeps a series that moved to Watched in place (held), so a
  // poster never vanishes under the finger after an answer
  const visibleSuggestions =
    mode === 'watched'
      ? grid.items.filter(
          (tile) =>
            wordsOf(tile, states.get(tile.seriesId) ?? tile.state) !==
            'onWatching',
        )
      : grid.items;

  // On tall viewports where 3–4 full poster rows fit cleanly above the fold,
  // auto-fetch the next page once so the grid fills the available space.
  useEffect(() => {
    if (
      trimmed ||
      grid.status !== 'ready' ||
      grid.nextPage === null ||
      grid.items.length === 0 ||
      visibleSuggestions.length >= targetCount
    ) {
      return;
    }
    onMore();
  }, [
    grid.items.length,
    grid.nextPage,
    grid.status,
    onMore,
    targetCount,
    trimmed,
    visibleSuggestions.length,
  ]);

  const line = gridLine(trimmed, search, grid, welcome);
  const lineClass = line.shown
    ? cn('text-meta text-white/60 tabular-nums', line.align)
    : 'sr-only';
  const subline = posterSubline(mode);
  const ghostGrid = <PosterGhostGrid pulse subline={subline} />;
  const tileGrid = (
    items: ReadonlyArray<AppWelcomeTile>,
    className: string,
    trailing?: ReactNode,
  ) => (
    <div className={className} data-slot="welcome-grid">
      {items.map((tile, index) => {
        const tileState = states.get(tile.seriesId) ?? tile.state;
        const standing = welcomeStanding(mode, tileState);
        const words = wordsOf(tile, tileState);
        const eager = index < 6;
        return (
          <WelcomeTile
            eager={eager}
            key={tile.seriesId}
            mode={mode}
            onOpen={onOpen}
            onPreloadCard={onPreloadCard}
            onTap={onTap}
            standing={standing}
            state={tileState}
            tile={tile}
            words={words}
          />
        );
      })}
      {trailing}
    </div>
  );

  let body: ReactNode;
  if (trimmed) {
    if (search.kind === 'loading' && search.ghosts) {
      body = ghostGrid;
    } else if (search.kind === 'offline') {
      body = (
        <GridMessage
          action={welcome.search.retry}
          body={welcome.search.offlineBody}
          onAction={onRetrySearch}
          title={welcome.search.offline}
        />
      );
    } else if (search.kind === 'error') {
      body = (
        <GridMessage
          action={welcome.search.retry}
          body={welcome.search.errorBody}
          onAction={onRetrySearch}
          title={welcome.search.error}
        />
      );
    } else if (search.kind === 'results' && search.items.length === 0) {
      body = (
        <GridMessage body={welcome.grid.noResultsBody} title={line.text} />
      );
    } else {
      const items = search.kind === 'results' ? search.items : grid.items;
      body = tileGrid(items, welcomePosterGrid(items.length));
    }
  } else if (grid.status === 'loading' && grid.items.length === 0) {
    body = ghostGrid;
  } else if (grid.status === 'error' && grid.items.length === 0) {
    body = (
      <GridMessage
        action={welcome.search.retry}
        onAction={onRetryGrid}
        title={welcome.search.suggestionsFailed}
      />
    );
  } else {
    const loadingMore = grid.status === 'more';
    const suggestionsGrid = welcomePosterGrid(
      visibleSuggestions.length,
      grid.nextPage !== null,
    );
    const trailing = loadingMore ? (
      <PosterGhostTiles subline={subline} />
    ) : null;
    body = (
      <div className="flex flex-col gap-10">
        {tileGrid(visibleSuggestions, suggestionsGrid, trailing)}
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

  // One status line for the whole grid, never remounted: screen readers
  // announce a live region's change, not one that arrives with its words.
  // Shown while searching and over results; read only otherwise (the
  // messages show their own words).
  return (
    <div className="flex flex-col gap-4">
      <p className={lineClass} role="status">
        {line.text}
      </p>
      {body}
    </div>
  );
}
