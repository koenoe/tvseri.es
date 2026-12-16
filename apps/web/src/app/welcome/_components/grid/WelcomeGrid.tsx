'use client';

import type { AppWelcome, WelcomeList } from '@tvseri.es/schemas';
import { useEffect } from 'react';

import cn from '@/lib/cn';
import { welcomeTileWords } from '@/lib/welcome/standing';

import type { Grid } from '../../_lib/useSuggestions';
import { useViewportFit } from '../../_lib/useViewportFit';
import type { SearchState } from '../../_lib/useWelcomeSearch';
import { posterTargetCount } from '../viewportFit';
import { gridLine } from './gridLine';
import { posterSubline } from './PosterGhost';
import SearchResults from './SearchResults';
import Suggestions from './Suggestions';
import { type TileProps, tileState } from './TileGrid';

/** A search result names its year */
const SEARCH_SUBLINE = posterSubline('search');

type Props = TileProps &
  Readonly<{
    grid: Grid;
    /** The list `grid` is, which says whether its tiles carry a subline */
    list: WelcomeList;
    onMore: () => void;
    onRetryGrid: () => void;
    onRetrySearch: () => void;
    query: string;
    search: SearchState;
    welcome: AppWelcome;
  }>;

/**
 * The shared poster grid for Watching and Watched: renders search results when
 * a query is active, otherwise the suggestions list with Show more and empty/
 * error states.
 */
export default function WelcomeGrid({
  grid,
  list,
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

  // Watched doesn't suggest what was picked on Watching, so every slot is
  // one to answer; a season stop picked here stays (it counts on Watching),
  // and Watching keeps a series that moved to Watched in place (held), so a
  // poster never vanishes under the finger after an answer
  const visibleSuggestions =
    mode === 'watched'
      ? grid.items.filter(
          (tile) =>
            welcomeTileWords(
              mode,
              tileState(tile, states),
              seenHere.has(tile.seriesId),
            ) !== 'onWatching',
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
    ? 'text-meta text-white/60 tabular-nums'
    : 'sr-only';
  // 12px under "Searching…", 16px under a count, as each line had its own
  const searching = line.shown && search.kind === 'loading';
  const stackClass = cn('flex flex-col', searching ? 'gap-3' : 'gap-4');
  const listSubline = posterSubline(list);
  const tiles: TileProps = {
    mode,
    onOpen,
    onPreloadCard,
    onTap,
    seenHere,
    states,
  };

  // One status line for the whole grid, never remounted: screen readers
  // announce a live region's change, not one that arrives with its words.
  // Shown while searching and over results; read only otherwise (the
  // messages show their own words).
  return (
    <div className={stackClass}>
      <p className={lineClass} role="status">
        {line.text}
      </p>
      {trimmed ? (
        <SearchResults
          noResults={line.text}
          onRetry={onRetrySearch}
          search={search}
          subline={SEARCH_SUBLINE}
          suggestions={grid.items}
          tiles={tiles}
          welcome={welcome}
        />
      ) : (
        <Suggestions
          grid={grid}
          items={visibleSuggestions}
          onMore={onMore}
          onRetry={onRetryGrid}
          subline={listSubline}
          tiles={tiles}
          welcome={welcome}
        />
      )}
    </div>
  );
}
