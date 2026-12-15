'use client';

import type { AppWelcome, EpisodeRef } from '@tvseri.es/schemas';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { UpToTabs } from '@/components/marking/UpToParts';
import SwapIn from '@/components/motion/SwapIn';
import Button from '@/components/ui/button/Button';
import { PULSE } from '@/components/ui/ghost/ghosts';
import { GHOST_FILL } from '@/components/ui/row/RowGhosts';
import cn from '@/lib/cn';
import { episodeLabel } from '@/lib/marking/copy';
import { ensureSeries } from '@/lib/marking/ensureSeries';
import { chipLabel, seasonChips, tally } from '@/lib/marking/history/chips';
import { useNextEpisode } from '@/lib/marking/hooks';
import {
  useMarkingStore,
  useMarkingStoreApi,
} from '@/lib/marking/MarkingProvider';
import useSeasonEpisodes from '@/lib/series/useSeasonEpisodes';
import { seasonsToOffer } from '@/lib/welcome/answers';
import { WELCOME_COPY } from '@/lib/welcome/copy';

const SHORT_DATE = new Intl.DateTimeFormat('en-US', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});
const GHOST_CHIPS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;
const GHOST_CHIP_CLASS = cn('h-10 w-full rounded-10', GHOST_FILL);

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
          <div className="max-h-[196px] overflow-y-auto overscroll-contain pr-1 [scrollbar-width:thin]">
            <SwapIn swapKey={tab}>
              <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-5">
                {chips.map((chip) => {
                  const na = chip.state === 'na';
                  const watched = chip.state === 'w';
                  const aria = `Up to ${episodeLabel(chip.ref, titleOf(chip.ref))}`;
                  const choose = na ? undefined : () => pick(chip.ref);
                  const ariaDisabled = na || undefined;
                  const chipTabIndex = na ? -1 : undefined;
                  const chipClass = cn(
                    'flex h-10 w-full select-none items-center justify-center rounded-10 text-body-sm font-medium tabular-nums transition-[background-color,color,box-shadow,scale] duration-150',
                    na
                      ? // contrast-exempt: disabled unaired episode chip
                        'cursor-default bg-white/4 text-white/30 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.07)]'
                      : watched
                        ? 'cursor-pointer bg-white/18 text-white shadow-[inset_0_0_0_1px_rgb(255_255_255/0.34)] hover:bg-white/24 active:scale-96'
                        : 'cursor-pointer bg-white/6 text-white/90 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.14)] hover:bg-white/14 hover:text-white active:scale-96',
                  );
                  return (
                    <button
                      aria-disabled={ariaDisabled}
                      aria-label={aria}
                      className={chipClass}
                      key={chip.ref.episodeNumber}
                      onClick={choose}
                      tabIndex={chipTabIndex}
                      type="button"
                    >
                      {chipLabel(chip.ref)}
                    </button>
                  );
                })}
              </div>
            </SwapIn>
          </div>
          {unairedNote ? (
            <p className="text-caption text-pink-light">{unairedNote}</p>
          ) : null}
        </>
      ) : failed ? (
        <div className="flex items-center justify-between gap-3 py-2">
          <p className="text-body-sm text-white/80">
            Episodes didn’t load right now.
          </p>
          <Button onClick={retry} size="sm" variant="tonal">
            {WELCOME_COPY.search.retry}
          </Button>
        </div>
      ) : (
        <div
          aria-hidden="true"
          className={cn('grid grid-cols-4 gap-2.5 sm:grid-cols-5', PULSE)}
        >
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
