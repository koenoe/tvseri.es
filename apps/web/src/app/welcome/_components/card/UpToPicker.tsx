'use client';

import type { AppWelcome, EpisodeRef } from '@tvseri.es/schemas';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { UpToChips, UpToTabs } from '@/components/marking/UpToParts';
import SwapIn from '@/components/motion/SwapIn';
import Button from '@/components/ui/button/Button';
import { PULSE } from '@/components/ui/ghost/ghosts';
import { GHOST_FILL } from '@/components/ui/row/RowGhosts';
import cn from '@/lib/cn';
import { dayMonth, toDate, utcParts } from '@/lib/format/date';
import { ensureSeries } from '@/lib/marking/ensureSeries';
import { seasonChips, tally } from '@/lib/marking/history/chips';
import { useNextEpisode } from '@/lib/marking/hooks';
import {
  useMarkingStore,
  useMarkingStoreApi,
} from '@/lib/marking/MarkingProvider';
import useSeasonEpisodes from '@/lib/series/useSeasonEpisodes';
import { seasonsToOffer } from '@/lib/welcome/answers';
import { WELCOME_COPY } from '@/lib/welcome/copy';
import { unairedNote } from '@/lib/welcome/words';

const GHOST_CHIPS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;
// the shared chip's box (`UpToChips`): 30px high, at least 58px wide
const GHOST_CHIP_CLASS = cn('h-7.5 w-[58px] rounded-[9px]', GHOST_FILL);

/** "Nov 8" for an air date, null without a readable one */
function shortAirDate(iso: string | null | undefined): string | null {
  if (!iso) {
    return null;
  }
  const date = toDate(iso);
  return Number.isNaN(date.getTime()) ? null : dayMonth(utcParts(date));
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
  const firstUnaired = chips.find((chip) => chip.state === 'na');
  const unairedAirDate = firstUnaired
    ? shortAirDate(
        season?.episodes.find(
          (episode) => episode.episodeNumber === firstUnaired.ref.episodeNumber,
        )?.airDate,
      )
    : null;
  const note = firstUnaired
    ? unairedNote(firstUnaired.ref.episodeNumber, unairedAirDate)
    : null;

  return (
    <div className="flex w-full flex-col gap-4 rounded-16 bg-white/8 p-5 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.14)] backdrop-blur-md">
      <div className="flex flex-col gap-1">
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
          {/* 4px all round inside the scroll, so a chip's focus ring isn't clipped */}
          <div className="-m-1 max-h-[204px] overflow-y-auto overscroll-contain p-1 pr-2 [scrollbar-width:thin]">
            <SwapIn swapKey={tab}>
              <UpToChips chips={chips} onPick={onPick} titleOf={titleOf} />
            </SwapIn>
          </div>
          {note ? <p className="text-caption text-pink-light">{note}</p> : null}
        </>
      ) : failed ? (
        <div className="flex items-center justify-between gap-3 py-2">
          <p className="text-body-sm text-white/80">
            {welcome.watching.upTo.failed}
          </p>
          <Button onClick={retry} size="sm" variant="tonal">
            {WELCOME_COPY.search.retry}
          </Button>
        </div>
      ) : (
        <div aria-hidden="true" className={cn('flex flex-wrap gap-1.5', PULSE)}>
          {GHOST_CHIPS.map((index) => (
            <span className={GHOST_CHIP_CLASS} key={index} />
          ))}
        </div>
      )}
      <p className="pt-1 text-caption text-white/60">
        {welcome.watching.datesLater}
      </p>
    </div>
  );
}
