'use client';

import type {
  AppWelcome,
  AppWelcomeState,
  AppWelcomeTile,
} from '@tvseri.es/schemas';
import { useCallback, useState } from 'react';

import { createLoader } from '@/lib/lazy/createLoader';
import { useLoader } from '@/lib/lazy/useLoader';
import type { WelcomeAnswer } from '@/lib/welcome/answers';

import { useTiles } from '../../_lib/TilesContext';
import useAnswer from '../../_lib/useAnswer';
import { useLatestArt } from '../../_lib/useSeriesCard';
import useSuggestions from '../../_lib/useSuggestions';
import useWelcomeSearch from '../../_lib/useWelcomeSearch';
import type { Art } from '../Ground';
import WelcomeGrid from '../grid/WelcomeGrid';
import WelcomeSearch from '../grid/WelcomeSearch';
import { WIDE_COLUMN } from '../layout';
import StepHead from '../StepHead';
import WelcomeScroll from '../WelcomeScroll';

const seriesCardLoader = createLoader(() =>
  import('../card/SeriesCard').then((module) => module.default),
);

type Props = Readonly<{
  onArt: (art: Art | null) => void;
  welcome: AppWelcome;
}>;

/**
 * Step 2 (Watching): tap an unmarked poster to open its Series Focus Card, or
 * tap an already marked poster to reset it with an Undo toast.
 */
export default function WatchingStep({ onArt, welcome }: Props) {
  const { remember, seenHere, states } = useTiles();
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState<AppWelcomeTile | null>(null);
  const [SeriesCard] = useLoader(seriesCardLoader, focused !== null);
  const { grid, more, retry: retryGrid } = useSuggestions('watching');
  const search = useWelcomeSearch(query, 'watching', remember);
  const runAnswer = useAnswer();

  const updateArt = useLatestArt(onArt);
  const openCard = useCallback(
    (tile: AppWelcomeTile) => {
      seriesCardLoader.preload();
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
  const handleTap = useCallback(
    (tile: AppWelcomeTile, current: AppWelcomeState) => {
      if (current) {
        void runAnswer(tile, { kind: 'remove' }, 'watching');
        return;
      }
      openCard(tile);
    },
    [openCard, runAnswer],
  );

  return (
    <div className="relative h-full">
      <WelcomeScroll>
        <main className={WIDE_COLUMN}>
          <StepHead
            body={welcome.watching.body}
            title={welcome.watching.title}
          />
          <WelcomeSearch
            label={welcome.grid.search}
            onChange={setQuery}
            query={query}
            state={search.state}
          />
          <WelcomeGrid
            grid={grid}
            mode="watching"
            onMore={more}
            onOpen={openCard}
            onPreloadCard={seriesCardLoader.preload}
            onRetryGrid={retryGrid}
            onRetrySearch={search.retry}
            onTap={handleTap}
            query={query}
            search={search.state}
            seenHere={seenHere}
            states={states}
            welcome={welcome}
          />
        </main>
      </WelcomeScroll>
      {SeriesCard ? (
        <SeriesCard
          mode="watching"
          onAnswer={handleAnswer}
          onClose={closeCard}
          tile={focused}
          welcome={welcome}
        />
      ) : null}
    </div>
  );
}
