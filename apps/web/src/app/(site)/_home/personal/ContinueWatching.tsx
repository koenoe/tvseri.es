'use client';

import type { UpNextItem } from '@tvseri.es/schemas';
import type { ReactNode } from 'react';
import CrossFade from '@/components/motion/CrossFade';
import ButtonLink from '@/components/ui/button/ButtonLink';
import { userGlyph } from '@/components/ui/icon/glyphs';
import type { UpNextArt } from '@/components/up-next/UpNextItemCard';
import useFinishHold from '@/components/up-next/useFinishHold';
import cn from '@/lib/cn';
import { HOME_TITLE } from '@/lib/home/homeCopy';
import { useLiveUpNext } from '@/lib/marking/hooks';
import profilePath from '@/lib/routing/profilePath';
import {
  CONTINUE_HEAD,
  CONTINUE_SECTION,
  CONTINUE_TITLE,
  continueGrid,
  LANE_UNDER_STRIP,
  PROFILE_BUTTON_HEAD,
  PROFILE_BUTTON_PHONE,
  PROFILE_LABEL,
  TILE_BESIDE_STRIP,
} from './continueLayout';
import HomeHint from './HomeHint';
import InProgressLane from './InProgressLane';
import liveContinue from './liveContinue';
import SyncStripPlace from './SyncStripPlace';
import UpNextTile from './UpNextTile';
import useStripClose from './useStripClose';

/**
 * The tile's cross-fade: the stack is the grid's item now, and each copy a
 * one-cell grid, so the card still stretches to the lane's height
 */
const TILE_FRAME = 'min-w-0';
const TILE_LAYER = 'grid grid-cols-[minmax(0,1fr)]';

type Props = Readonly<{
  /** the first item's show art (backdrop, logo), null when it failed */
  first: UpNextArt | null;
  /** The first sync the strip says is done (which one): it can be closed */
  finishedSync?: string | null;
  /** Whether the viewer had a sync note on this render (undefined if connections failed) */
  hasSyncNote?: boolean;
  /** Whether a first sync's strip showed on this render (undefined if connections failed) */
  hasSyncStrip?: boolean;
  /** the second item's, for when the first leaves (caught up after a mark) */
  second?: UpNextArt | null;
  /** the viewer's Up next, most recent first (at most 8); none: the strip alone */
  items: ReadonlyArray<UpNextItem>;
  /** every show in it, drawn or not */
  count: number;
  /** the clock for "yesterday" and "Next Sun Nov 15" (the server's, or the preview's) */
  now: number;
  syncNote?: ReactNode;
  /** A first sync's strip (`SyncStrip`), in its place (`SyncStripPlace`) */
  syncStrip?: ReactNode;
  username: string;
}>;

/**
 * Continue watching: a
 * one-click resume right under the spotlight. Title + a 36px "Your
 * profile" button, then the Up next tile beside the In progress lane, on
 * the tile's glass and at its height (stacked below 1024; on the phone the
 * lane's head and one row, and "Your profile · 5 in progress" under it).
 * Rendered only signed in; without a show, only a first sync's strip.
 *
 * The items read through the marking core (`useLiveUpNext`): a mark from
 * the ⋯ Remote moves the tile and the lane rows on at once, and a
 * show with nothing aired left leaves the row (the next one takes the tile,
 * as the next load would draw it, cross-fading in; keyed on the show, so
 * the next episode of the same one is a plain update). When your own mark
 * finished the show, it completes first and the next comes a beat later
 * (`useFinishHold`), as on the profile's Up next.
 */
export default function ContinueWatching({
  count: serverCount,
  finishedSync = null,
  first,
  hasSyncNote,
  hasSyncStrip,
  items: serverItems,
  now,
  second = null,
  syncNote = null,
  syncStrip = null,
  username,
}: Props) {
  const live = useLiveUpNext(serverItems);
  // a show your mark finished holds a beat before the next (or the end);
  // meanwhile the row is drawn as it was, the next show still in the lane
  const { finishing, shown: head } = useFinishHold(live[0]);
  const strip = useStripClose(finishedSync);
  const stripHint = hasSyncStrip && strip.open;
  if (!head) {
    // caught up: nothing, the sync note with it (its place is the row's
    // head), but a first sync's strip, alone; the next visit's slot holds
    // nothing but that strip (`HomeHint`)
    return (
      <>
        {syncStrip ? (
          <SyncStripPlace place="alone" strip={strip}>
            {syncStrip}
          </SyncStripPlace>
        ) : null}
        <HomeHint slot="none" syncNote={hasSyncNote} syncStrip={stripHint} />
      </>
    );
  }
  const items = finishing
    ? [head, ...live.filter((item) => item.seriesId !== head.seriesId)]
    : live;
  const art =
    head.seriesId === serverItems[0]?.seriesId
      ? first
      : head.seriesId === serverItems[1]?.seriesId
        ? second
        : null;
  const { count, hasLane, laneCount, laneRows } = liveContinue(
    serverCount,
    serverItems.length,
    items.length,
  );
  const profileHref = profilePath(username);
  const hasStrip = syncStrip !== null && strip.open;
  const grid = continueGrid(hasLane, hasStrip);
  const tileFrame = cn(TILE_FRAME, hasStrip && TILE_BESIDE_STRIP);
  const laneClass = hasStrip ? LANE_UNDER_STRIP : undefined;
  // one string, so the pill truncates it as one label
  const phoneProfileLabel = hasLane
    ? `${PROFILE_LABEL} · ${count} in progress`
    : PROFILE_LABEL;
  return (
    <section
      aria-labelledby="continue-watching-title"
      className={CONTINUE_SECTION}
      data-slot="continue"
    >
      <HomeHint
        laneRows={laneRows}
        slot="continue"
        syncNote={hasSyncNote}
        syncStrip={stripHint}
      />
      <div className={CONTINUE_HEAD}>
        <h2 className={CONTINUE_TITLE} id="continue-watching-title">
          {HOME_TITLE['continue-watching']}
        </h2>
        <span className="min-w-0 flex-1" />
        {syncNote}
        <ButtonLink
          className={PROFILE_BUTTON_HEAD}
          href={profileHref}
          icon={userGlyph}
          size="sm"
        >
          {PROFILE_LABEL}
        </ButtonLink>
      </div>
      <div className={grid}>
        {syncStrip ? (
          <SyncStripPlace place="side" strip={strip}>
            {syncStrip}
          </SyncStripPlace>
        ) : null}
        <CrossFade
          className={TILE_LAYER}
          frame={tileFrame}
          swapKey={head.seriesId}
        >
          <UpNextTile finishing={finishing} item={head} now={now} show={art} />
        </CrossFade>
        {hasLane ? (
          <InProgressLane
            className={laneClass}
            count={laneCount}
            items={items}
            now={now}
          />
        ) : null}
        <ButtonLink
          className={PROFILE_BUTTON_PHONE}
          href={profileHref}
          icon={userGlyph}
          size="sm"
        >
          {phoneProfileLabel}
        </ButtonLink>
      </div>
    </section>
  );
}
