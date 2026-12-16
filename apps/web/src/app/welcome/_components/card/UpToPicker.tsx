'use client';

import type { AppWelcome, EpisodeRef } from '@tvseri.es/schemas';
import { useCallback, useMemo, useState } from 'react';

import {
  COMPACT_SEASON_LIMIT,
  SEASON_FRAME_MANY,
  SEASON_ROW,
  SEASON_ROW_FEW,
  SEASON_TAB,
  seasonLabel,
  UpToChips,
  UpToTabs,
} from '@/components/marking/UpToParts';
import SwapIn from '@/components/motion/SwapIn';
import Button from '@/components/ui/button/Button';
import { HIT_Y } from '@/components/ui/button/hitArea';
import { PULSE } from '@/components/ui/ghost/ghosts';
import { GHOST_FILL } from '@/components/ui/row/RowGhosts';
import cn from '@/lib/cn';
import { dayMonth, toDate, utcParts } from '@/lib/format/date';
import { seasonChips, tally } from '@/lib/marking/history/chips';
import { useNextEpisode } from '@/lib/marking/hooks';
import { useMarkingStore } from '@/lib/marking/MarkingProvider';
import useSeasonEpisodes from '@/lib/series/useSeasonEpisodes';
import { seasonsToOffer } from '@/lib/welcome/answers';
import { unairedNote } from '@/lib/welcome/words';

import PickerPanel from './PickerPanel';

const GHOST_CHIPS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;
// the shared chip's box (`UpToChips`): 30px high, at least 58px wide
const GHOST_CHIP_CLASS = cn('h-7.5 w-[58px] rounded-[9px]', GHOST_FILL);
const GHOST_TAB = cn(SEASON_TAB, 'text-transparent');
const GHOST_DOT = cn('block size-1.5 shrink-0 rounded-full', GHOST_FILL);
const GHOST_ROW_FEW = cn(SEASON_ROW, SEASON_ROW_FEW, GHOST_FILL);
const GHOST_FRAME_MANY = cn(SEASON_FRAME_MANY, GHOST_FILL);
/** The chips' scroll, 4px all round, so a chip's focus ring isn't clipped */
const CHIPS_SCROLL =
  '-m-1 max-h-[204px] overflow-y-auto overscroll-contain p-1 pr-2 [scrollbar-width:thin]';

/**
 * The picker before its series is read: the seasons' tabs as many as the
 * series has (`seasons`, from its tile), each its label's width, and a
 * season's chips, in the boxes the loaded tabs and chips take
 */
function PickerGhost({ seasons }: Readonly<{ seasons: number }>) {
  const numbers = Array.from({ length: seasons }, (_, index) => index + 1);
  const tabs = numbers.map((seasonNumber) => (
    <span className={GHOST_TAB} key={seasonNumber}>
      <i className={GHOST_DOT} />
      {seasonLabel(seasonNumber)}
    </span>
  ));
  return (
    <div aria-hidden="true" className={cn('flex flex-col gap-4', PULSE)}>
      {seasons > COMPACT_SEASON_LIMIT ? (
        <div className={GHOST_FRAME_MANY}>
          <span className="block h-7.5 flex-1" />
        </div>
      ) : seasons > 1 ? (
        <div className={GHOST_ROW_FEW}>{tabs}</div>
      ) : null}
      <div className={CHIPS_SCROLL}>
        <div className="flex flex-wrap gap-1.5">
          {GHOST_CHIPS.map((index) => (
            <span className={GHOST_CHIP_CLASS} key={index} />
          ))}
        </div>
      </div>
    </div>
  );
}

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
 * The card seeds the series (`useSeriesSeed`); this draws its view.
 */
export default function UpToPicker({
  failed,
  onPick,
  onRetry,
  seasons,
  seriesId,
  welcome,
}: Readonly<{
  /** The card's seed of the series failed: Try again instead of the chips */
  failed: boolean;
  onPick: (ref: EpisodeRef) => void;
  onRetry: () => void;
  /** How many seasons the series has, before it is read (its tile's) */
  seasons: number;
  seriesId: number;
  welcome: AppWelcome;
}>) {
  const view = useMarkingStore((state) => state.series[seriesId]?.view);
  const next = useNextEpisode(seriesId) ?? null;
  const [selectedTab, setSelectedTab] = useState<number | null>(null);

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
    <PickerPanel
      note={welcome.watching.upTo.body}
      title={welcome.watching.upTo.title}
    >
      {tabs.length > 0 ? (
        <>
          {tabs.length > 1 ? (
            <UpToTabs onPick={setSelectedTab} seasons={tabs} tab={tab} />
          ) : null}
          <div className={CHIPS_SCROLL}>
            <SwapIn swapKey={tab}>
              <UpToChips chips={chips} onPick={onPick} titleOf={titleOf} />
            </SwapIn>
          </div>
          {note ? <p className="text-caption text-pink-light">{note}</p> : null}
        </>
      ) : failed ? (
        <div className="flex items-center justify-between gap-3 py-2">
          <p className="text-body-sm text-white/80" role="alert">
            {welcome.watching.upTo.failed}
          </p>
          <Button
            className={HIT_Y[4]}
            onClick={onRetry}
            size="sm"
            variant="tonal"
          >
            {welcome.search.retry}
          </Button>
        </div>
      ) : (
        <PickerGhost seasons={seasons} />
      )}
      <p className="pt-1 text-caption text-white/60">
        {welcome.watching.datesLater}
      </p>
    </PickerPanel>
  );
}
