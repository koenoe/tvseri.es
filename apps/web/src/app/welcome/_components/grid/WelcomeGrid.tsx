'use client';

import type {
  AppWelcome,
  AppWelcomeState,
  AppWelcomeTile,
} from '@tvseri.es/schemas';
import { useEffect } from 'react';

import Button from '@/components/ui/button/Button';
import { fill, WELCOME_COPY } from '@/lib/welcome/copy';
import {
  type WelcomeStanding,
  welcomeStanding,
  welcomeTileWords,
} from '@/lib/welcome/standing';

import type { Grid } from '../../_lib/useSuggestions';
import { useViewportFit } from '../../_lib/useViewportFit';
import type { SearchState } from '../../_lib/useWelcomeSearch';
import { welcomePosterGrid } from '../layout';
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

  const subline = posterSubline(mode);
  const ghostGrid = <PosterGhostGrid pulse subline={subline} />;

  if (trimmed) {
    if (search.kind === 'loading' && search.ghosts) {
      return (
        <div className="flex flex-col gap-3">
          <p aria-live="polite" className="text-meta text-white/60">
            {WELCOME_COPY.search.searching}
          </p>
          {ghostGrid}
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
      const noResultsTitle = fill(welcome.grid.noResults, { q: trimmed });
      return (
        <GridMessage body={welcome.grid.noResultsBody} title={noResultsTitle} />
      );
    }
    const items = search.kind === 'results' ? search.items : grid.items;
    const countLabel =
      search.kind === 'results'
        ? search.items.length === 1
          ? WELCOME_COPY.search.result
          : fill(WELCOME_COPY.search.results, { n: search.items.length })
        : null;
    const resultsGrid = welcomePosterGrid(items.length);
    return (
      <div className="flex flex-col gap-4">
        {countLabel ? (
          <p
            aria-live="polite"
            className="text-meta text-white/60 tabular-nums"
          >
            {countLabel}
          </p>
        ) : null}
        <div className={resultsGrid} data-slot="welcome-grid">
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
        </div>
      </div>
    );
  }

  if (grid.status === 'loading' && grid.items.length === 0) {
    return ghostGrid;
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

  const loadingMore = grid.status === 'more';
  const suggestionsGrid = welcomePosterGrid(
    visibleSuggestions.length,
    grid.nextPage !== null,
  );

  return (
    <div className="flex flex-col gap-10">
      <div className={suggestionsGrid} data-slot="welcome-grid">
        {visibleSuggestions.map((tile, index) => {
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
        {loadingMore ? <PosterGhostTiles subline={subline} /> : null}
      </div>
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
