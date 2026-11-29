import type { Overview } from '@tvseri.es/schemas';
import LaneRowGhost from '@/components/lane-row/LaneRowGhost';
import { Ghost, ghostCircle, TextLine } from '@/components/ui/ghost/ghosts';
import { inboxGlyph } from '@/components/ui/icon/glyphs';
import { formatAirWeekdayDate } from '@/lib/format/airDate';
import { loadOverview } from '../../_data/overview';
import type { Profile } from '../../_data/profile';
import { isDayZero } from '../../_lib/dayZero';
import { seasonRuntimesOf } from '../../_lib/seasonRuntimes';
import EmptyState from '../blocks/EmptyState';
import LaneGhost, { GhostRows, ShowAllGhost } from '../blocks/LaneGhost';
import { LANE_CAPS } from '../blocks/laneCaps';
import {
  OUT_NOW_CONTROLS,
  OUT_NOW_ROW,
  OUT_NOW_ROW_GHOST,
} from './lane-rows/OutNowRow';
import OutNowLane from './out-now/OutNowLane';

/**
 * Out now: a show's latest episode while fewer than three wait (more is
 * Catching up), and a whole season for 14 days after it completes. Owner
 * only. The lane follows the viewer's marks (`OutNowLane`): a watched
 * episode or season folds out, and the empty state rises in after the
 * last, so the server draws it either way.
 */
export default async function OutNow({
  profile,
}: Readonly<{ profile: Profile }>) {
  const overview = await loadOverview(profile);
  const emptySub = emptyLine(overview);
  const empty = (
    <EmptyState glyph={inboxGlyph} sub={emptySub} title="Nothing new out" />
  );
  const rows = overview.outNow.map((item) => ({
    item,
    seasonRuntimes:
      item.kind === 'season-complete'
        ? seasonRuntimesOf(item, overview.upNext)
        : undefined,
  }));
  const now = Date.now();
  return <OutNowLane empty={empty} now={now} rows={rows} />;
}

function emptyLine(overview: Overview) {
  const next = overview.comingUp[0];
  if (isDayZero(overview) || !next) {
    return 'New episodes of your series, the day they land.';
  }
  return (
    <>
      Next: <span className="font-medium text-white">{next.title}</span>,{' '}
      {formatAirWeekdayDate(next.date)}
    </>
  );
}

/** A row's ghosts: the poster, the title, the facts, the eye and the ⋯ */
const ROW_POSTER = (
  <Ghost className="h-[51px] w-[34px] shrink-0 rounded-[5px]" />
);
const ROW_TITLE = <TextLine className="text-body-sm" width="w-32" />;
const ROW_FACTS = <TextLine className="text-meta" width="w-24" />;
const CONTROL_CIRCLE = ghostCircle();
const ROW_CONTROLS = (
  <span className={OUT_NOW_CONTROLS}>
    <span className={CONTROL_CIRCLE} />
    <span className={CONTROL_CIRCLE} />
  </span>
);

function OutNowRowGhost() {
  return (
    <LaneRowGhost
      end={ROW_CONTROLS}
      facts={ROW_FACTS}
      ghost={OUT_NOW_ROW_GHOST}
      layout={OUT_NOW_ROW}
      poster={ROW_POSTER}
      title={ROW_TITLE}
    />
  );
}

/** Out now's placeholder: the capped lane (two rows and Show all), untinted */
export function OutNowSkeleton() {
  return (
    <LaneGhost title="Out now">
      <GhostRows
        className="flex flex-col gap-5 px-1 pt-0.5 pb-1"
        count={LANE_CAPS.outNow}
      >
        <OutNowRowGhost />
      </GhostRows>
      <ShowAllGhost />
    </LaneGhost>
  );
}
