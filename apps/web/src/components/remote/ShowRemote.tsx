'use client';

import type { CircleButtonSize } from '@/components/ui/button/buttonStyles';
import type { EstimateNote } from '@/lib/format/returnEstimate';
import type { AiringBinge } from '@/lib/series/binge';

import BigKey from './BigKey';
import ExtraSection from './ExtraSection';
import { smallKeys } from './keys';
import { useRemoteMarking } from './marking';
import type { RemotePlacement } from './place';
import Remote from './Remote';
import SeasonSection from './SeasonSection';
import SmallKeys, { type HistoryAction } from './SmallKeys';
import type { NextToAir, RemoteEpisode, RemoteSection } from './types';
import type { RemoteMount } from './useRemoteMount';

type KeysProps = HistoryAction &
  Readonly<{
    /**
     * The airing season to wait out (the show page's, `loadAiringBinge`);
     * elsewhere the seed route's
     */
    binge?: AiringBinge | null;
    /** Titles and stills for the big key (the next-up season is enough). */
    episodes?: ReadonlyArray<RemoteEpisode>;
    /** The viewer finished a show that is over: the big key says "Finished" */
    finished?: boolean;
    /** `TvSeries.hasAired`: before that the big key is disabled (“Not aired yet”). */
    hasAired: boolean;
    /** A renewed show with no date: when it is probably back (`estimateNote`). */
    nextSeason?: EstimateNote;
    /** The reason under a disabled big key (`TvSeries.nextEpisodeToAir`). */
    nextToAir?: NextToAir | null;
    seriesId: number;
  }>;

export type ShowRemoteProps = KeysProps &
  RemoteMount &
  Readonly<{
    /** The Admin row, admins only: drawn after a rule, after E F W. */
    extraSection?: RemoteSection;
    className?: string;
    onClose?: () => void;
    /** Beside the ⋯ (the show page), or under it (a tile: the Library) */
    placement?: RemotePlacement;
    seriesName: string;
    /** The ⋯ circle: 48 in the show hero's action row. */
    size?: CircleButtonSize;
  }>;

const NO_EPISODES: ReadonlyArray<RemoteEpisode> = [];

function ShowKeys({
  binge: pageBinge,
  episodes = NO_EPISODES,
  extraSection,
  finished,
  hasAired,
  historyHref,
  nextSeason,
  nextToAir,
  onEditHistory,
  seriesId,
  seriesName,
}: KeysProps & Readonly<{ extraSection?: RemoteSection; seriesName: string }>) {
  const marking = useRemoteMarking(seriesId);
  const models = smallKeys('show', marking.status);
  // The page's answer wins, its null too; elsewhere the seed route's
  const binge = pageBinge === undefined ? marking.wait.binge : pageBinge;
  return (
    <>
      <BigKey
        episodes={episodes}
        finished={finished}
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
      {binge ? (
        <SeasonSection
          binge={binge}
          keepOpen
          marking={marking}
          seriesName={seriesName}
        />
      ) : null}
      {extraSection ? <ExtraSection section={extraSection} /> : null}
    </>
  );
}

/**
 * The show page's ⋯ and its Remote: Watched next
 * episode (N), Edit watch history (E), favourites (F), watchlist (W), and
 * while a season airs weekly its Season section: Wait for the full season (B).
 *
 * @example
 * <ShowRemote seriesId={136315} seriesName="The Bear" hasAired historyHref={`${showPath(id, slug)}?history`} onEditHistory={openHistory} episodes={season} />
 */
export default function ShowRemote({
  className,
  focusOnMount,
  onClose,
  openOnMount,
  placement = 'side',
  seriesName,
  size = 48,
  ...keys
}: ShowRemoteProps) {
  return (
    <Remote
      className={className}
      focusOnMount={focusOnMount}
      onClose={onClose}
      openOnMount={openOnMount}
      placement={placement}
      seriesName={seriesName}
      triggerSize={size}
    >
      <ShowKeys {...keys} seriesName={seriesName} />
    </Remote>
  );
}
