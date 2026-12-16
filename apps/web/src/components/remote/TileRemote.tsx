'use client';

import type { CircleButtonSize } from '@/components/ui/button/buttonStyles';
import type { IconSize } from '@/components/ui/icon/types';

import type { RemotePlacement } from './place';
import Remote from './Remote';
import RemoteKeys, { type RemoteKeysProps } from './RemoteKeys';
import type { RemoteMount } from './useRemoteMount';

export type TileRemoteProps = Pick<
  RemoteKeysProps,
  'binge' | 'episodes' | 'historyHref' | 'mayWait' | 'onLeave' | 'seriesId'
> &
  RemoteMount &
  Readonly<{
    className?: string;
    /** The tile's colour (its backdrop colour): the phone sheet's dim. */
    ink?: string;
    seriesName: string;
    /** The ⋯ glyph, 20 by default; Home's Up next tile draws 22. */
    iconSize?: IconSize;
    /** The ⋯ circle: 32 on the tile. */
    size?: CircleButtonSize;
    /** Under the ⋯, right-aligned or growing right (a Library tile) */
    placement?: Extract<RemotePlacement, 'below' | 'below-start'>;
  }>;

/**
 * The ⋯ on the owner's In progress tile and its Remote: Watched next episode
 * (N), Edit watch history (E), favourites (F), watchlist (W), while a season airs weekly its Season
 * section: Wait to binge (B, closes as Q does; the lanes fold the
 * show out), then This series: Snooze (S; latched on the Library's Snoozed
 * shelf: Back to watching) and Stopped watching (Q; latched on its Stopped
 * shelf: Watching again). Opens under the ⋯.
 *
 * @example
 * <TileRemote seriesId={136315} seriesName="The Bear" ink={tile.backdropColor} historyHref="/136315/the-bear?season=3&history" episodes={season} onLeave={animateOut} />
 */
export default function TileRemote({
  className,
  focusOnMount,
  iconSize,
  ink,
  openOnMount,
  placement = 'below',
  seriesName,
  size = 32,
  ...keys
}: TileRemoteProps) {
  return (
    <Remote
      className={className}
      focusOnMount={focusOnMount}
      ink={ink}
      openOnMount={openOnMount}
      placement={placement}
      seriesName={seriesName}
      triggerIconSize={iconSize}
      triggerSize={size}
    >
      {/* a tile's show has aired; B closes the Remote as Q does */}
      <RemoteKeys {...keys} hasAired keepOpen={false} seriesName={seriesName} />
    </Remote>
  );
}
