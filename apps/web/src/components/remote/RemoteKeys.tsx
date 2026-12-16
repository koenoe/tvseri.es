'use client';

import type { ReactNode } from 'react';

import type { EstimateNote } from '@/lib/format/returnEstimate';

import BigKey from './BigKey';
import { smallKeys } from './keys';
import { useRemoteMarking } from './marking';
import SeasonSection, { type SeasonSectionProps } from './SeasonSection';
import SmallKeys, { type HistoryAction } from './SmallKeys';
import StopSection from './StopSection';
import type { NextToAir, RemoteEpisode } from './types';

export type RemoteKeysProps = HistoryAction &
  SeasonSectionProps &
  Readonly<{
    /** Titles and stills for the big key (the next-up season is enough). */
    episodes?: ReadonlyArray<RemoteEpisode>;
    /** `TvSeries.hasAired`: before that the big key is disabled (“Not aired yet”). */
    hasAired: boolean;
    /** A renewed show with no date: when it is probably back (`estimateNote`). */
    nextSeason?: EstimateNote;
    /** The reason under a disabled big key (`TvSeries.nextEpisodeToAir`). */
    nextToAir?: NextToAir | null;
    /** After S or Q (a snooze or stop, or their end): animate the tile out. */
    onLeave?: () => void;
    seriesId: number;
  }>;

const NO_EPISODES: ReadonlyArray<RemoteEpisode> = [];

/**
 * Every Remote's keys, the show page's and a tile's: the big key, E F W,
 * the Season section and This series. `keepOpen`: B leaves the Remote open
 * (the show page) or closes it as Q does (a tile, whose lane folds the show
 * out). `children` follow the keys (the show page's Admin row).
 */
export default function RemoteKeys({
  binge,
  children,
  episodes = NO_EPISODES,
  hasAired,
  historyHref,
  keepOpen,
  mayWait,
  nextSeason,
  nextToAir,
  onEditHistory,
  onLeave,
  seriesId,
  seriesName,
}: RemoteKeysProps &
  Readonly<{ children?: ReactNode; keepOpen: boolean; seriesName: string }>) {
  const marking = useRemoteMarking(seriesId);
  const models = smallKeys(marking.status);
  return (
    <>
      <BigKey
        episodes={episodes}
        hasAired={hasAired}
        marking={marking}
        nextSeason={nextSeason}
        nextToAir={nextToAir}
        seriesId={seriesId}
      />
      <SmallKeys
        historyHref={historyHref}
        marking={marking}
        models={models}
        onEditHistory={onEditHistory}
      />
      <SeasonSection
        binge={binge}
        keepOpen={keepOpen}
        marking={marking}
        mayWait={mayWait}
        seriesId={seriesId}
        seriesName={seriesName}
      />
      <StopSection
        marking={marking}
        onLeave={onLeave}
        seriesName={seriesName}
      />
      {children}
    </>
  );
}
