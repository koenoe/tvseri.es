import LaneRowGhost from '@/components/lane-row/LaneRowGhost';
import EmptyState from '@/components/ui/empty/EmptyState';
import { Ghost, ghostCircle, TextLine } from '@/components/ui/ghost/ghosts';
import { flagGlyph } from '@/components/ui/icon/glyphs';
import { closestLabel } from '@/lib/profile/almostDoneCopy';
import { isDayZero } from '@/lib/profile/dayZero';
import { libraryPath } from '@/lib/routing/profilePath';
import { loadOverview } from '../../_data/overview';
import { upNextProofFor } from '../../_lib/upNextProof';
import HeadLink from '../blocks/HeadLink';
import LaneGhost, {
  GhostRows,
  LinkGhost,
  ShowAllGhost,
} from '../blocks/LaneGhost';
import type { LaneBlockProps } from '../blocks/laneBlock';
import { LANE_CAPS } from '../blocks/laneCaps';
import AlmostDoneLane from './almost-done/AlmostDoneLane';
import {
  ALMOST_DONE_POSTER,
  ALMOST_DONE_ROW,
  ALMOST_DONE_ROW_GHOST,
} from './almost-done/almostDoneLayout';

/**
 * Almost done: seasons one or two episodes from their end. Empty names the
 * closest show once there is one, and describes itself on day 0. The lane
 * follows the viewer's marks (`AlmostDoneLane`): a row moves on to the next
 * episode, a finished season folds out, and the empty state rises in after the
 * last, so the server draws it either way.
 */
export default async function AlmostDone({
  id = 'almost-done',
  profile,
}: LaneBlockProps) {
  const overview = await loadOverview(profile);
  const { closest, items } = overview.almostDone;
  const dayZero = isDayZero(overview);
  const href = libraryPath(profile.user.username, 'watching');
  // No dead ends: no link while the Watching shelf would be empty
  const link =
    overview.upNext.length === 0 ? null : (
      <HeadLink href={href}>All in progress</HeadLink>
    );
  const sub = closest ? (
    <>
      Closest is <b className="font-semibold text-white/80">{closest.title}</b>,{' '}
      {closestLabel(closest.toGo)}.
    </>
  ) : (
    'Seasons with an episode or two to go.'
  );
  const empty = (
    <EmptyState
      glyph={flagGlyph}
      line
      sub={sub}
      title={dayZero ? 'No finish line yet' : 'No finish line in sight'}
    />
  );
  const rows = items.map((item) => ({
    item,
    proof: upNextProofFor(item, overview.upNext),
  }));
  return <AlmostDoneLane empty={empty} id={id} link={link} rows={rows} />;
}

const ROW_POSTER = <Ghost className={ALMOST_DONE_POSTER} />;
const ROW_TITLE = (
  <>
    <TextLine className="text-body-sm" width="w-28" />
    <TextLine className="text-caption max-md:hidden" width="w-10" />
  </>
);
const ROW_FACTS = <TextLine className="text-meta" width="w-36" />;
const EYE_CIRCLE = ghostCircle();
const ROW_EYE = <span className={EYE_CIRCLE} />;

function AlmostDoneRowGhost() {
  return (
    <LaneRowGhost
      end={ROW_EYE}
      facts={ROW_FACTS}
      ghost={ALMOST_DONE_ROW_GHOST}
      layout={ALMOST_DONE_ROW}
      poster={ROW_POSTER}
      title={ROW_TITLE}
    />
  );
}

export function AlmostDoneSkeleton() {
  const link = <LinkGhost width="w-28" />;
  return (
    <LaneGhost link={link} title="Almost done">
      <GhostRows className="flex flex-col gap-2.5" count={LANE_CAPS.almostDone}>
        <AlmostDoneRowGhost />
      </GhostRows>
      <ShowAllGhost />
    </LaneGhost>
  );
}
