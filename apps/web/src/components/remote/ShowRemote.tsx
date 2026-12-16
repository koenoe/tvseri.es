'use client';

import type { CircleButtonSize } from '@/components/ui/button/buttonStyles';

import ExtraSection from './ExtraSection';
import type { RemotePlacement } from './place';
import Remote from './Remote';
import RemoteKeys, { type RemoteKeysProps } from './RemoteKeys';
import type { RemoteSection } from './types';
import type { RemoteMount } from './useRemoteMount';

export type ShowRemoteProps = Omit<RemoteKeysProps, 'onLeave'> &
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

/**
 * The show page's ⋯ and its Remote: Watched next
 * episode (N), Edit watch history (E), favourites (F), watchlist (W),
 * while a season airs weekly its Season section: Wait to binge
 * (B), and This series: Snooze (S, latched: Back to watching) and Stopped
 * watching (Q, latched: Watching again).
 *
 * @example
 * <ShowRemote seriesId={136315} seriesName="The Bear" hasAired historyHref={`${showPath(id, slug)}?history`} onEditHistory={openHistory} episodes={season} />
 */
export default function ShowRemote({
  className,
  extraSection,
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
      <RemoteKeys {...keys} keepOpen seriesName={seriesName}>
        {extraSection ? <ExtraSection section={extraSection} /> : null}
      </RemoteKeys>
    </Remote>
  );
}
