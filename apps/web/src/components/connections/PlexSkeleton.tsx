import cn from '@/lib/cn';
import MediaServerGroup from './MediaServerGroup';
import { ServiceRowGhost } from './pass/PassGhosts';

/**
 * Media server while Plex's state loads (`MediaServer`): its heading and
 * Plex's row, the line a ghost. Where this browser last saw Plex linked
 * (`data-plex` on <html>, set before the first paint, `lib/viewer/htmlHints.ts`)
 * it is a pass in the wallet (its ghost is the wallet's), so this is
 * nothing. Inert.
 */
export default function PlexSkeleton({
  className,
}: Readonly<{ className?: string }>) {
  const classes = cn(
    '[html:is([data-plex=wait],[data-plex=on],[data-plex=paused])_&]:hidden',
    className,
  );
  return (
    <div aria-hidden="true" className={classes} inert>
      <MediaServerGroup>
        <ServiceRowGhost service="plex" />
      </MediaServerGroup>
    </div>
  );
}
