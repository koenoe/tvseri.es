import AppRowGhost from './AppRowGhost';
import PlexStatusLine from './PlexStatusLine';

/** Which shape shows: `data-plex` on <html> (pre-paint, `lib/viewer/htmlHints.ts`). */
const SHOWN = {
  // not connected, also the default when no hint is on this browser
  none: 'block [html[data-plex=wait]_&]:hidden [html[data-plex=on]_&]:hidden [html[data-plex=paused]_&]:hidden',
  on: 'hidden [html[data-plex=on]_&]:block [html[data-plex=paused]_&]:block',
  wait: 'hidden [html[data-plex=wait]_&]:block',
} as const;

const NONE_STATUS = <PlexStatusLine lastReceivedAt={null} state="none" />;
const WAIT_STATUS = <PlexStatusLine lastReceivedAt={null} state="wait" />;

/**
 * The Plex row while its status loads: shut (it opens on a press). Its
 * status is the words this browser last saw where they are fixed (`data-plex`
 * on <html>, picked by CSS before the first paint): Not connected without a
 * hint, Waiting for the first scrobble; a line while receiving, whose time
 * is the state that's loading.
 */
export default function PlexSkeleton() {
  return (
    <>
      <div className={SHOWN.none}>
        <AppRowGhost name="Plex" status={NONE_STATUS} />
      </div>
      <div className={SHOWN.wait}>
        <AppRowGhost name="Plex" status={WAIT_STATUS} />
      </div>
      <div className={SHOWN.on}>
        <AppRowGhost name="Plex" />
      </div>
    </>
  );
}
