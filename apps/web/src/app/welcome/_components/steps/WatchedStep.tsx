'use client';

import type {
  AppWelcome,
  AppWelcomeTile,
  WelcomeList,
} from '@tvseri.es/schemas';
import { useCallback, useMemo, useState } from 'react';

import { Segmented, SegmentedItem } from '@/components/ui/button/Segmented';
import { createLoader } from '@/lib/lazy/createLoader';
import { useLoader } from '@/lib/lazy/useLoader';
import { watchedTabs } from '@/lib/welcome/answer';
import type { WelcomeAnswer } from '@/lib/welcome/answers';
import type { WelcomeStanding } from '@/lib/welcome/standing';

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
  hasServices: boolean;
  onArt: (art: Art | null) => void;
  welcome: AppWelcome;
}>;

/**
 * Step 3 (Watched): tap an unmarked poster to mark "Seen it all", tap an
 * already marked poster to reset it with an Undo toast, or tap the layers
 * button to pick a season stop.
 */
export default function WatchedStep({ hasServices, onArt, welcome }: Props) {
  const tabs = useMemo(() => watchedTabs(hasServices), [hasServices]);
  const [selectedList, setSelectedList] = useState<WelcomeList>(
    () => tabs[0]?.list ?? 'top-rated',
  );
  const list = tabs.some((tab) => tab.list === selectedList)
    ? selectedList
    : (tabs[0]?.list ?? 'top-rated');
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState<AppWelcomeTile | null>(null);
  const [SeriesCard] = useLoader(seriesCardLoader, focused !== null);
  const { seenHere, states } = useTiles();
  const { grid, more, retry: retryGrid } = useSuggestions(list);
  const search = useWelcomeSearch(query);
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
      void runAnswer(tile, answer, 'watched');
    },
    [runAnswer],
  );
  const handleTap = useCallback(
    (tile: AppWelcomeTile, standing: WelcomeStanding) => {
      if (standing === 'held') {
        openCard(tile);
        return;
      }
      if (standing === 'ticked') {
        void runAnswer(tile, { kind: 'remove' }, 'watched');
        return;
      }
      if (tile.premiere) {
        openCard(tile);
        return;
      }
      updateArt(tile.seriesId);
      void runAnswer(tile, { kind: 'seenAll' }, 'watched');
    },
    [openCard, runAnswer, updateArt],
  );

  return (
    <div className="relative h-full">
      <WelcomeScroll>
        <main className={WIDE_COLUMN}>
          <StepHead body={welcome.watched.body} title={welcome.watched.title} />
          <div className="flex flex-col items-stretch gap-5">
            <WelcomeSearch
              clearLabel={welcome.search.clear}
              label={welcome.grid.search}
              onChange={setQuery}
              query={query}
            />
            {tabs.length > 1 ? (
              <div className="flex max-w-full justify-center">
                <div className="max-w-full overflow-x-auto overscroll-x-contain scrollbar-none">
                  <Segmented
                    data-slot="welcome-tabs"
                    label={welcome.watched.title}
                  >
                    {tabs.map((tab) => {
                      const pressed = tab.list === list;
                      const select = () => setSelectedList(tab.list);
                      return (
                        <SegmentedItem
                          className="max-sm:px-2.5"
                          key={tab.list}
                          onClick={select}
                          pressed={pressed}
                        >
                          {tab.label}
                        </SegmentedItem>
                      );
                    })}
                  </Segmented>
                </div>
              </div>
            ) : null}
          </div>
          <WelcomeGrid
            grid={grid}
            list={list}
            mode="watched"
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
          mode="watched"
          onAnswer={handleAnswer}
          onClose={closeCard}
          tile={focused}
          welcome={welcome}
        />
      ) : null}
    </div>
  );
}
