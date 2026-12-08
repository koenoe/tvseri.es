import type { UpNextItem } from '@tvseri.es/schemas';
import { formatDuration } from '@tvseri.es/utils';
import Image from 'next/image';
import { memo } from 'react';

import LaneRow from '@/components/lane-row/LaneRow';
import RowRemote from '@/components/remote/RowRemote';
import { bingeGlyph, clockGlyph } from '@/components/ui/icon/glyphs';
import MetaItem from '@/components/ui/meta/MetaItem';
import {
  lastWatchedSyncLabel,
  RECENT_SYNC_TILE_MS,
} from '@/components/up-next/upNextCopy';
import cn from '@/lib/cn';
import { bingeRowFact, upNextWait } from '@/lib/profile/upNextWait';
import showPath from '@/lib/routing/showPath';

import {
  CONTINUE_REMOTE,
  IN_PROGRESS_ROW,
  LANE_POSTER,
  LANE_POSTER_EMPTY,
  LANE_REMOTE,
} from './continueLayout';
import { finishLine } from './format';

const REMOTE = cn(CONTINUE_REMOTE, LANE_REMOTE);

/**
 * The poster and the title open the show, as the profile's lane rows do; the
 * ⋯ beside them is the row's action. Memoised, as the Up next tile: a row
 * re-renders only when its own show moves on.
 */
function InProgressRow({
  className,
  item,
  now,
}: Readonly<{ className?: string; item: UpNextItem; now?: number }>) {
  const segments = Array.from(
    { length: Math.max(item.seasonTotal, 0) },
    (_, n) => n < item.seasonWatched,
  );
  const progress = {
    label: `${item.seasonWatched} of ${item.seasonTotal} episodes watched`,
    segments,
  };
  const finish =
    item.timeLeftMinutes === null ? null : finishLine(item.timeLeftMinutes);
  const short =
    item.timeLeftMinutes === null
      ? ''
      : `${formatDuration(item.timeLeftMinutes)} to finish`;
  const poster = item.posterImage ? (
    <Image
      alt=""
      className={LANE_POSTER}
      height={72}
      sizes="48px"
      src={item.posterImage}
      width={48}
    />
  ) : (
    <span className={LANE_POSTER_EMPTY} />
  );
  const recentSync =
    now !== undefined &&
    item.lastWatchedAt !== null &&
    now - item.lastWatchedAt < RECENT_SYNC_TILE_MS
      ? lastWatchedSyncLabel(item, now)
      : null;
  // An airing weekly season says its drip ("7 of 10 out · all out Dec 18")
  const drip = bingeRowFact(item);
  const facts = recentSync ? (
    <span className="group/meta-item meta-item shrink">
      <span className="meta-sep">, </span>
      <span className="truncate" title={recentSync}>
        {recentSync}
      </span>
    </span>
  ) : drip ? (
    <MetaItem icon={bingeGlyph} iconSize={12} shrink title={drip}>
      {drip}
    </MetaItem>
  ) : finish ? (
    <MetaItem icon={clockGlyph} iconSize={12} shrink title={finish}>
      {short}
      <span className="max-md:hidden"> the season</span>
    </MetaItem>
  ) : null;
  const wait = upNextWait(item);
  const remote = (
    <RowRemote
      {...wait}
      className={REMOTE}
      season={item.season}
      seriesId={item.seriesId}
      slug={item.slug}
      title={item.title}
    />
  );
  const toGo = `${item.toWatch} to go`;
  const href = showPath(item.seriesId, item.slug);
  return (
    <LaneRow
      className={className}
      code={item.code}
      count={toGo}
      end={remote}
      facts={facts}
      href={href}
      layout={IN_PROGRESS_ROW}
      poster={poster}
      progress={progress}
      title={item.title}
    />
  );
}

const MemoInProgressRow = memo(InProgressRow);
MemoInProgressRow.displayName = 'InProgressRow';

export default MemoInProgressRow;
