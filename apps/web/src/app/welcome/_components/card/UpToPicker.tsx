'use client';

import type { AppWelcome, EpisodeRef } from '@tvseri.es/schemas';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { UpToChips, UpToTabs } from '@/components/marking/UpToParts';
import SwapIn from '@/components/motion/SwapIn';
import Button from '@/components/ui/button/Button';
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
import { WELCOME_COPY } from '@/lib/welcome/copy';

const EMPTY_PLAN = { mark: [], unmark: [] };
const SHORT_DATE = new Intl.DateTimeFormat('en-US', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

function formatShortAirDate(iso: string | null | undefined): string | null {
  if (!iso) {
    return null;
  }
  const date = new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return SHORT_DATE.format(date);
}

/**
 * In-place "I'm up to…" episode picker inside the welcome's series focus card:
 * seasons tabs + history chips, every mark undated ("You can add dates later").
 */
export default function UpToPicker({
  onPick,
  seriesId,
  welcome,
}: Readonly<{
  onPick: (ref: EpisodeRef) => void;
  seriesId: number;
  welcome: AppWelcome;
}>) {
  const store = useMarkingStoreApi();
  const view = useMarkingStore((state) => state.series[seriesId]?.view);
  const next = useNextEpisode(seriesId) ?? null;
  const [selectedTab, setSelectedTab] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `attempt` retries a failed seed
  useEffect(() => {
    if (view) {
      setFailed(false);
      return;
    }
    let live = true;
    setFailed(false);
    void ensureSeries(store, seriesId).then((seeded) => {
      if (live && !seeded) {
        setFailed(true);
      }
    });
    return () => {
      live = false;
    };
  }, [attempt, seriesId, store, view]);

  const retry = useCallback(() => setAttempt((count) => count + 1), []);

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
  const firstUnaired = chips.find((chip) => chip.state === 'na');
  const unairedAirDate = firstUnaired
    ? formatShortAirDate(
        season?.episodes.find(
          (episode) => episode.episodeNumber === firstUnaired.ref.episodeNumber,
        )?.airDate,
      )
    : null;
  const unairedNote = firstUnaired
    ? `E${firstUnaired.ref.episodeNumber} ${
        unairedAirDate ? `is out ${unairedAirDate}` : 'isn’t out yet'
      }; the episodes after it aren’t either.`
    : null;

  return (
    <div className="flex w-full max-w-[600px] flex-col gap-3 rounded-16 bg-white/9 p-4 ring-1 ring-white/10 backdrop-blur-md">
      <div>
        <p className="text-body-sm font-semibold text-white">
          {welcome.watching.upTo.title}
        </p>
        <p className="text-caption text-white/60">
          {welcome.watching.upTo.body}
        </p>
      </div>
      {tabs.length > 0 ? (
        <>
          {tabs.length > 1 ? (
            <UpToTabs onPick={setSelectedTab} seasons={tabs} tab={tab} />
          ) : null}
          <div className="max-h-[180px] overflow-y-auto pr-1 [scrollbar-width:thin]">
            <SwapIn swapKey={tab}>
              <UpToChips
                chips={chips}
                onPick={pick}
                plan={plan}
                target={null}
                titleOf={titleOf}
              />
            </SwapIn>
          </div>
          {unairedNote ? (
            <p className="text-caption text-pink-light">{unairedNote}</p>
          ) : null}
        </>
      ) : failed ? (
        <div className="flex items-center justify-between gap-3 py-2">
          <p className="text-body-sm text-white/75">
            Episodes didn’t load right now.
          </p>
          <Button onClick={retry} size="sm" variant="tonal">
            {WELCOME_COPY.search.retry}
          </Button>
        </div>
      ) : (
        <p className="py-3 text-body-sm text-white/60">Loading episodes…</p>
      )}
      <p className="text-caption text-white/60">
        {welcome.watching.datesLater}
      </p>
    </div>
  );
}
