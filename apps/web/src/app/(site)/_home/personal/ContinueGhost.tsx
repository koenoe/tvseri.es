import LaneRowGhost from '@/components/lane-row/LaneRowGhost';
import Badge from '@/components/ui/button/Badge';
import {
  ButtonFace,
  FLAT,
  ghostCircle,
  Line,
  PULSE,
} from '@/components/ui/ghost/ghosts';
import { userGlyph } from '@/components/ui/icon/glyphs';
import Dot from '@/components/ui/lane/Dot';
import { LaneGhost as BaseLaneGhost } from '@/components/ui/lane/Lane';
import { HOME_LANE } from '@/components/ui/lane/laneLooks';
import { GHOST_FILL } from '@/components/ui/row/RowGhosts';
import UpNextCardGhost from '@/components/up-next/UpNextCardGhost';
import cn from '@/lib/cn';
import { HOME_TITLE } from '@/lib/home/homeCopy';

import {
  CONTINUE_HEAD,
  CONTINUE_SECTION,
  CONTINUE_TITLE,
  continueGrid,
  IN_PROGRESS_ROW,
  IN_PROGRESS_ROW_GHOST,
  LANE_GHOST_BODY,
  LANE_GHOST_HEIGHT,
  LANE_GHOST_ROW_BY_HINT,
  LANE_POSTER_EMPTY,
  LANE_REMOTE,
  LANE_ROW_PHONE_HIDDEN,
  LANE_ROWS,
  LANE_TITLE_TEXT,
  PROFILE_BUTTON_HEAD,
  PROFILE_BUTTON_PHONE,
  PROFILE_LABEL,
  STANDALONE_SYNC_FRAME,
  STANDALONE_SYNC_NOTE,
  SYNC_NOTE_ICON,
} from './continueLayout';

/**
 * The grid pulses as one layer, so the ghosts inside carry the fill only. The
 * lane is drawn: most viewers have more than one show in progress (one show has
 * no lane).
 */

const LANE_GHOST_ROWS = Array.from({ length: LANE_ROWS }, (_, n) => n);

const DOT = <Dot colour={FLAT} tone="cyan" />;
const COUNT = <Badge className={FLAT} variant="count" />;

const CARD_ACTION_CIRCLE = ghostCircle();
const CARD_ACTION = <span className={CARD_ACTION_CIRCLE} />;

const ROW_POSTER = <span className={LANE_POSTER_EMPTY} />;
const ROW_TITLE = (
  <>
    <Line className="h-6" width="w-28" />
    <Line className="h-5" width="w-10" />
  </>
);
const ROW_FACTS = <Line className="h-5" width="w-24" />;
const ROW_REMOTE_CIRCLE = ghostCircle(LANE_REMOTE);
const ROW_REMOTE = <span className={ROW_REMOTE_CIRCLE} />;

function LaneGhost() {
  return (
    <BaseLaneGhost
      className={LANE_GHOST_HEIGHT}
      count={COUNT}
      dot={DOT}
      look={HOME_LANE}
      placeholder="continue-lane"
      title={LANE_TITLE_TEXT}
    >
      <div className={LANE_GHOST_BODY}>
        {LANE_GHOST_ROWS.map((n) => {
          const hidden = cn(
            n > 0 && LANE_ROW_PHONE_HIDDEN,
            LANE_GHOST_ROW_BY_HINT[n],
          );
          return (
            <LaneRowGhost
              className={hidden}
              end={ROW_REMOTE}
              facts={ROW_FACTS}
              ghost={IN_PROGRESS_ROW_GHOST}
              key={n}
              layout={IN_PROGRESS_ROW}
              poster={ROW_POSTER}
              title={ROW_TITLE}
            />
          );
        })}
      </div>
    </BaseLaneGhost>
  );
}

const GRID = cn(continueGrid(true), PULSE);

const SYNC_NOTE_HEAD_GHOST =
  'hidden shrink-0 items-center [html[data-home-sync]_&]:md:inline-flex [html[data-home-sync]_&]:md:animate-ghost md:-my-1.5 md:-mr-1 md:h-9 md:gap-2 md:px-3';
const SYNC_NOTE_STANDALONE_GHOST = cn(
  'inline-flex shrink-0 items-center h-9 gap-2 px-3',
  PULSE,
  STANDALONE_SYNC_NOTE,
);
const SYNC_NOTE_GHOST_ICON = cn(SYNC_NOTE_ICON, 'rounded-full', GHOST_FILL);
const SYNC_NOTE_GHOST_BAR = cn('h-3 w-52 rounded-full', GHOST_FILL);

export function SyncNoteStandaloneGhost() {
  return (
    <div
      aria-hidden
      className={STANDALONE_SYNC_FRAME}
      data-placeholder="continue-sync-only"
    >
      <span className={SYNC_NOTE_STANDALONE_GHOST}>
        <span className={SYNC_NOTE_GHOST_ICON} />
        <span className={SYNC_NOTE_GHOST_BAR} />
      </span>
    </div>
  );
}

export default function ContinueGhost() {
  return (
    <section
      aria-hidden
      className={CONTINUE_SECTION}
      data-placeholder="continue"
    >
      <div className={CONTINUE_HEAD}>
        <h2 className={CONTINUE_TITLE}>{HOME_TITLE['continue-watching']}</h2>
        <span className="min-w-0 flex-1" />
        <span className={SYNC_NOTE_HEAD_GHOST} data-placeholder="sync-note">
          <span className={SYNC_NOTE_GHOST_ICON} />
          <span className={SYNC_NOTE_GHOST_BAR} />
        </span>
        <ButtonFace className={PROFILE_BUTTON_HEAD} icon={userGlyph}>
          {PROFILE_LABEL}
        </ButtonFace>
      </div>
      <div className={GRID}>
        <UpNextCardGhost actions={CARD_ACTION} />
        <LaneGhost />
        <ButtonFace className={PROFILE_BUTTON_PHONE} icon={userGlyph}>
          {PROFILE_LABEL}
          <Line className="h-5" width="w-24" />
        </ButtonFace>
      </div>
    </section>
  );
}
