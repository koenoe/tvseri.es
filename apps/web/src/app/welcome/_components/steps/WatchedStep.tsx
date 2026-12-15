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
import { fill } from '@/lib/welcome/copy';
import { primaryAction } from '@/lib/welcome/flow';

import { isSeenState, useTiles } from '../../_lib/TilesContext';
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
import { SCROLL_PANE, WIDE_COLUMN } from '../layout';
import StepHead from '../StepHead';
import type { StepNav } from '../Welcome';

type Props = Readonly<{
  hasServices: boolean;
  nav: StepNav;
  onArt: (art: Art | null) => void;
  welcome: AppWelcome;
}>;

/**
 * Step 3 (Watched): tap any poster to toggle "Seen it all", or tap the
 * layers button to open its Series Focus Card and pick a season stop.
 */
export default function WatchedStep({
  hasServices,
  nav,
  onArt,
  welcome,
}: Props) {
  const tabs = useMemo(() => watchedTabs(hasServices), [hasServices]);
  const [selectedList, setSelectedList] = useState<WelcomeList>(
    () => tabs[0]?.list ?? 'top-rated',
  );
  const list = tabs.some((tab) => tab.list === selectedList)
    ? selectedList
    : (tabs[0]?.list ?? 'top-rated');
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState<AppWelcomeTile | null>(null);
  const { known, remember, seenHere, states } = useTiles();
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
      if (tile.premiere) {
        openCard(tile);
        return;
      }
      const current = states.get(tile.seriesId) ?? tile.state;
      // Already tracked as Watching from step 2: open the card instead of
      // silently overwriting their Watching progress with "Seen it all".
      if (
        current &&
        !seenHere.has(tile.seriesId) &&
        current.kind === 'watching'
      ) {
        openCard(tile);
        return;
      }
      const alreadySeen =
        current?.kind === 'finished' || current?.kind === 'up-to-date';
      if (!alreadySeen) {
        updateArt(tile.seriesId);
      }
      void runAnswer(
        tile,
        alreadySeen ? { kind: 'remove' } : { kind: 'seenAll' },
        'watched',
      );
    },
    [openCard, runAnswer, seenHere, states, updateArt],
  );
  const handleRemove = useCallback(
    (tile: AppWelcomeTile) => {
      void runAnswer(tile, { kind: 'remove' }, 'watched');
    },
    [runAnswer],
  );

  const seenItems = useMemo<ReadonlyArray<PickItem>>(() => {
    const items: PickItem[] = [];
    for (const tile of known.values()) {
      const state = states.get(tile.seriesId) ?? tile.state;
      if (isSeenState(state, seenHere.has(tile.seriesId)) && state) {
        items.push({ label: state.label, tile });
      }
    }
    return items;
  }, [known, seenHere, states]);

  const seenLabel = fill(welcome.watched.seen, { n: seenItems.length });
  const actionLabel = primaryAction({
    count: seenItems.length,
    last: nav.last,
    step: 'watched',
  });

  return (
    <div className="relative h-full">
      <div className={SCROLL_PANE}>
        <main className={WIDE_COLUMN}>
          <StepHead body={welcome.watched.body} title={welcome.watched.title} />
          <div className="flex flex-col items-center gap-4">
            <WelcomeSearch
              label={welcome.grid.search}
              onChange={setQuery}
              query={query}
              state={search.state}
            />
            <div className="flex flex-wrap items-center justify-center gap-3">
              {tabs.length > 1 ? (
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
              ) : null}
              <PicksBar
                items={seenItems}
                label={seenLabel}
                onOpen={openCard}
                onRemove={handleRemove}
              />
            </div>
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
      </div>
      <SeriesCard
        mode="watched"
        onAnswer={handleAnswer}
        onClose={closeCard}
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
