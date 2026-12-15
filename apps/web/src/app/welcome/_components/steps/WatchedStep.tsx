'use client';

import type {
  AppWelcome,
  AppWelcomeTile,
  WelcomeList,
} from '@tvseri.es/schemas';
import { useCallback, useMemo, useState } from 'react';

import { Segmented, SegmentedItem } from '@/components/ui/button/Segmented';
import { watchedTabs } from '@/lib/welcome/answer';
import type { WelcomeAnswer } from '@/lib/welcome/answers';

import { useTiles } from '../../_lib/TilesContext';
import useAnswer from '../../_lib/useAnswer';
import { useLatestArt } from '../../_lib/useSeriesCard';
import useSuggestions from '../../_lib/useSuggestions';
import useWelcomeSearch from '../../_lib/useWelcomeSearch';
import SeriesCard from '../card/SeriesCard';
import type { Art } from '../Ground';
import WelcomeGrid from '../grid/WelcomeGrid';
import WelcomeSearch from '../grid/WelcomeSearch';
import { WIDE_COLUMN } from '../layout';
import StepHead from '../StepHead';
import WelcomeScroll from '../WelcomeScroll';

type Props = Readonly<{
  hasServices: boolean;
  onArt: (art: Art | null) => void;
  welcome: AppWelcome;
}>;

/**
 * Step 3 (Watched): tap any poster to toggle "Seen it all", or tap the
 * layers button to open its Series Focus Card and pick a season stop.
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
  const { remember, states } = useTiles();
  const { grid, more, retry: retryGrid } = useSuggestions(list, remember);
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
      void runAnswer(tile, answer, 'watched');
    },
    [runAnswer],
  );
  const handleTap = useCallback(
    (tile: AppWelcomeTile) => {
      const current = states.get(tile.seriesId) ?? tile.state;
      if (current) {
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
    [openCard, runAnswer, states, updateArt],
  );

  return (
    <div className="relative h-full">
      <WelcomeScroll>
        <main className={WIDE_COLUMN}>
          <StepHead body={welcome.watched.body} title={welcome.watched.title} />
          <div className="flex flex-col items-stretch gap-5">
            <WelcomeSearch
              label={welcome.grid.search}
              onChange={setQuery}
              query={query}
              state={search.state}
            />
            {tabs.length > 1 ? (
              <div className="flex justify-center">
                <Segmented label={welcome.watched.title}>
                  {tabs.map((tab) => {
                    const pressed = tab.list === list;
                    const select = () => setSelectedList(tab.list);
                    return (
                      <SegmentedItem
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
            ) : null}
          </div>
          <WelcomeGrid
            grid={grid}
            mode="watched"
            onMore={more}
            onOpen={openCard}
            onRetryGrid={retryGrid}
            onRetrySearch={search.retry}
            onTap={handleTap}
            query={query}
            search={search.state}
            states={states}
            welcome={welcome}
          />
        </main>
      </WelcomeScroll>
      <SeriesCard
        mode="watched"
        onAnswer={handleAnswer}
        onClose={closeCard}
        tile={focused}
        welcome={welcome}
      />
    </div>
  );
}
