import CodeBadge from '@/components/ui/button/CodeBadge';
import {
  ButtonFace,
  FLAT,
  Ghost,
  TextLine,
} from '@/components/ui/ghost/ghosts';
import MetaRow from '@/components/ui/meta/MetaRow';
import { GHOST_FILL } from '@/components/ui/row/RowGhosts';
import cn from '@/lib/cn';
import { isDayZero } from '@/lib/profile/dayZero';
import { loadOverview } from '../../_data/overview';
import LaneGhost, {
  GhostRows,
  LinkGhost,
  ShowAllGhost,
} from '../blocks/LaneGhost';
import type { LaneBlockProps } from '../blocks/laneBlock';
import { LANE_CAPS } from '../blocks/laneCaps';
import { LANE_ROW_BUTTON } from '../blocks/laneRowButton';
import PausedLane from './paused/PausedLane';
import { lastWatchedLine, pausedEmptyLine } from './paused/pausedCopy';
import {
  PAUSED_ACTIONS,
  PAUSED_META,
  PAUSED_NOTE,
  PAUSED_POSTER,
  PAUSED_QUESTION,
  PAUSED_QUESTION_CLASS,
  PAUSED_ROW,
  PAUSED_ROWS,
  PAUSED_SNOOZE_NOTE,
  PAUSED_TITLE,
} from './paused/pausedLayout';

const POSTER = cn('row-span-2 shrink-0', PAUSED_POSTER);
const TITLE = cn(PAUSED_TITLE, 'flex');

/**
 * Paused: in-progress series not watched for over 3 months, asked "Still
 * watching?". Snooze or Stop watching sets a pref; neither takes the series
 * out of In progress (Snooze sets it aside for 3 months, Stop watching
 * takes it out of every lane).
 */
export default async function Paused({
  id = 'paused',
  profile,
}: LaneBlockProps) {
  const overview = await loadOverview(profile);
  const now = Date.now();
  const rows = overview.paused.map((item) => ({
    code: item.lastWatchedCode,
    lastWatched: lastWatchedLine(item, now),
    lastWatchedAt: item.lastWatchedAt,
    posterImage: item.posterImage,
    seriesId: item.seriesId,
    slug: item.slug,
    title: item.title,
  }));
  const emptyLine = pausedEmptyLine(isDayZero(overview));
  return <PausedLane emptyLine={emptyLine} id={id} rows={rows} />;
}

const ROW_GHOST = cn(PAUSED_ROW, GHOST_FILL);

function PausedRowGhost() {
  return (
    <div className={ROW_GHOST}>
      <Ghost className={POSTER} />
      <TextLine className={TITLE} width="w-28" />
      <span className={PAUSED_META}>
        <MetaRow className="h-[22px] flex-1 gap-2.5" fit="drop">
          <CodeBadge className={FLAT} size="meta" />
          <TextLine className="text-meta" width="w-28" />
        </MetaRow>
      </span>
      <span className={PAUSED_ACTIONS}>
        <ButtonFace className={LANE_ROW_BUTTON} variant="outline">
          Snooze
        </ButtonFace>
        <ButtonFace className={LANE_ROW_BUTTON} variant="outline">
          Stop watching
        </ButtonFace>
      </span>
      <span className={PAUSED_NOTE}>{PAUSED_SNOOZE_NOTE}</span>
    </div>
  );
}

export function PausedSkeleton() {
  const link = <LinkGhost width="w-14" />;
  return (
    <LaneGhost link={link} title="Paused">
      <p className={PAUSED_QUESTION_CLASS}>{PAUSED_QUESTION}</p>
      <GhostRows
        className={cn('flex flex-col gap-2.5', PAUSED_ROWS)}
        count={LANE_CAPS.paused}
      >
        <PausedRowGhost />
      </GhostRows>
      <ShowAllGhost />
    </LaneGhost>
  );
}
