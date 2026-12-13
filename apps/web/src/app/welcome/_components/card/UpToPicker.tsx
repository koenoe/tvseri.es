'use client';

import type { AppWelcome, EpisodeRef } from '@tvseri.es/schemas';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { UpToChips, UpToTabs } from '@/components/marking/UpToParts';
import SwapIn from '@/components/motion/SwapIn';
import Button from '@/components/ui/button/Button';
import { arrowLeftGlyph } from '@/components/ui/icon/glyphs';
import { ensureSeries } from '@/lib/marking/ensureSeries';
import { seasonChips, tally } from '@/lib/marking/history/chips';
import { useNextEpisode } from '@/lib/marking/hooks';
import {
  useMarkingStore,
  useMarkingStoreApi,
} from '@/lib/marking/MarkingProvider';
import { upToPlan } from '@/lib/marking/progress';
import useSeasonEpisodes from '@/lib/series/useSeasonEpisodes';
import { seasonsToOffer } from '@/lib/welcome/answers';

const EMPTY_PLAN = { mark: [], unmark: [] };

/**
 * In-place "I'm up to…" episode picker inside the welcome's series focus card:
 * seasons tabs + history chips, every mark undated ("You can add dates later").
 */
export default function UpToPicker({
  onBack,
  onPick,
  seriesId,
  welcome,
}: Readonly<{
  onBack: () => void;
  onPick: (ref: EpisodeRef) => void;
  seriesId: number;
  welcome: AppWelcome;
}>) {
  const store = useMarkingStoreApi();
  const view = useMarkingStore((state) => state.series[seriesId]?.view);
  const next = useNextEpisode(seriesId) ?? null;
  const [selectedTab, setSelectedTab] = useState<number | null>(null);

  useEffect(() => {
    if (!view) {
      void ensureSeries(store, seriesId);
    }
  }, [seriesId, store, view]);

  const seasonNumbers = useMemo(
    () => (view ? seasonsToOffer(view) : []),
    [view],
  );
  const tab =
    selectedTab !== null && seasonNumbers.includes(selectedTab)
      ? selectedTab
      : (next?.seasonNumber ?? seasonNumbers[0] ?? 1);
  const season = useSeasonEpisodes(seriesId, tab);

  const tabs = useMemo(
    () =>
      view
        ? seasonNumbers.map((seasonNumber) => ({
            seasonNumber,
            state: tally(seasonChips(view, seasonNumber, next)).state,
          }))
        : [],
    [next, seasonNumbers, view],
  );
  const chips = useMemo(
    () => (view ? seasonChips(view, tab, next) : []),
    [next, tab, view],
  );
  const titleOf = useCallback(
    (ref: EpisodeRef) =>
      season?.episodes.find(
        (episode) => episode.episodeNumber === ref.episodeNumber,
      )?.title,
    [season],
  );
  const pick = useCallback(
    (ref: EpisodeRef) => {
      onPick(ref);
    },
    [onPick],
  );
  const plan = view && next ? upToPlan(view, next) : EMPTY_PLAN;

  return (
    <div className="flex w-full max-w-[600px] flex-col gap-3 rounded-16 bg-black/45 p-4 backdrop-blur-md">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-body-sm font-semibold text-white">
            {welcome.watching.upTo.title}
          </p>
          <p className="text-caption text-white/60">
            {welcome.watching.upTo.body}
          </p>
        </div>
        <Button
          icon={arrowLeftGlyph}
          onClick={onBack}
          size="xs"
          variant="quiet"
        >
          {welcome.actions.back}
        </Button>
      </div>
      {tabs.length > 0 ? (
        <>
          <UpToTabs onPick={setSelectedTab} seasons={tabs} tab={tab} />
          <SwapIn swapKey={tab}>
            <UpToChips
              chips={chips}
              onPick={pick}
              plan={plan}
              target={null}
              titleOf={titleOf}
            />
          </SwapIn>
        </>
      ) : (
        <p className="py-3 text-body-sm text-white/60">Loading episodes…</p>
      )}
      <p className="text-caption text-white/60">
        {welcome.watching.datesLater}
      </p>
    </div>
  );
}
