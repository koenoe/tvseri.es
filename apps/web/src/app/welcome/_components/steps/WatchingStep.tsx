'use client';

import type { AppWelcome, AppWelcomeTile } from '@tvseri.es/schemas';
import { useCallback, useMemo, useState } from 'react';

import type { WelcomeAnswer } from '@/lib/welcome/answers';
import { fill } from '@/lib/welcome/copy';
import { primaryAction } from '@/lib/welcome/flow';

import { isWatchingState, useTiles } from '../../_lib/TilesContext';
import useAnswer from '../../_lib/useAnswer';
import { useLatestArt } from '../../_lib/useSeriesCard';
import useSuggestions from '../../_lib/useSuggestions';
import useWelcomeSearch from '../../_lib/useWelcomeSearch';
import ActionBar from '../ActionBar';
import SeriesCard from '../card/SeriesCard';
import type { Art } from '../Ground';
import PicksBar, { type PickItem } from '../grid/PicksBar';
import WelcomeGrid from '../grid/WelcomeGrid';
import WelcomeSearch from '../grid/WelcomeSearch';
import { WIDE_COLUMN } from '../layout';
import StepHead from '../StepHead';
import type { StepNav } from '../Welcome';
import WelcomeScroll from '../WelcomeScroll';

type Props = Readonly<{
  nav: StepNav;
  onArt: (art: Art | null) => void;
  welcome: AppWelcome;
}>;

/**
 * Step 2 (Watching): tap any poster to open its Series Focus Card and say
 * where you're up to ("I'm up to…", "Just started", "Seen it all", or
 * "Watchlist" for upcoming series).
 */
export default function WatchingStep({ nav, onArt, welcome }: Props) {
  const { known, remember, seenHere, states } = useTiles();
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState<AppWelcomeTile | null>(null);
  const { grid, more, retry: retryGrid } = useSuggestions('watching', remember);
  const search = useWelcomeSearch(query, remember);
  const runAnswer = useAnswer();

  const updateArt = useLatestArt(onArt);
  const openCard = useCallback(
    (tile: AppWelcomeTile) => {
      setFocused(tile);
      updateArt(tile.seriesId);
    },
    [updateArt],
  );
  const closeCard = useCallback(() => setFocused(null), []);
  const handleAnswer = useCallback(
    (tile: AppWelcomeTile, answer: WelcomeAnswer) => {
      void runAnswer(tile, answer, 'watching');
    },
    [runAnswer],
  );
  const handleRemove = useCallback(
    (tile: AppWelcomeTile) => {
      void runAnswer(tile, { kind: 'remove' }, 'watching');
    },
    [runAnswer],
  );

  const picks = useMemo<ReadonlyArray<PickItem>>(() => {
    const list: PickItem[] = [];
    for (const tile of known.values()) {
      if (seenHere.has(tile.seriesId)) {
        continue;
      }
      const state = states.get(tile.seriesId) ?? tile.state;
      if (isWatchingState(state) && state) {
        list.push({ label: state.label, tile });
      }
    }
    return list;
  }, [known, seenHere, states]);

  const picksLabel = fill(welcome.watching.picked, { n: picks.length });
  const actionLabel = primaryAction({
    count: picks.length,
    last: nav.last,
    step: 'watching',
  });

  return (
    <div className="relative h-full">
      <WelcomeScroll>
        <main className={WIDE_COLUMN}>
          <StepHead
            body={welcome.watching.body}
            title={welcome.watching.title}
          />
          <div className="flex flex-col gap-5">
            <WelcomeSearch
              label={welcome.grid.search}
              onChange={setQuery}
              query={query}
              state={search.state}
            />
            <PicksBar
              items={picks}
              label={picksLabel}
              onOpen={openCard}
              onRemove={handleRemove}
            />
          </div>
          <WelcomeGrid
            grid={grid}
            mode="watching"
            onMore={more}
            onOpen={openCard}
            onRetryGrid={retryGrid}
            onRetrySearch={search.retry}
            onTap={openCard}
            query={query}
            search={search.state}
            states={states}
            welcome={welcome}
          />
        </main>
      </WelcomeScroll>
      <SeriesCard
        mode="watching"
        onAnswer={handleAnswer}
        onClose={closeCard}
        state={focused ? (states.get(focused.seriesId) ?? focused.state) : null}
        tile={focused}
        welcome={welcome}
      />
      <ActionBar
        label={actionLabel}
        last={nav.last}
        onBack={nav.back}
        onPrimary={nav.forward}
      />
    </div>
  );
}
