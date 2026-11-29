import { GHOST_FILL } from '@/components/ui/row/RowGhosts';
import cn from '@/lib/cn';

import {
  DIARY_DAY,
  DIARY_MONTH,
  DIARY_MONTH_HEADER,
  DIARY_POSTER,
  DIARY_ROW_END_CELL,
  DIARY_ROW_GRID,
  DIARY_ROW_META_CELL,
  DIARY_ROW_RADIUS,
  DIARY_ROW_TEXT,
  DIARY_ROW_TITLE_CELL,
  DIARY_ROWS,
  DIARY_RUN,
  DIARY_RUN_LINE,
  DIARY_RUN_LIST,
} from './diaryStyles';

/**
 * Each day's rows on a first screen, as their episode lines: 0 for one
 * episode, a run's always-open lines (up to three) otherwise. A run's
 * length past its lines isn't known, so no pill.
 */
const DAYS = [[0], [0], [0, 3], [0], [0], [0]] as const;

/** The diary pulses as one layer; the shapes carry the fill only */
const GHOST = cn('block rounded-6', GHOST_FILL);
const CARD_GHOST = cn('block', DIARY_ROW_RADIUS, GHOST_FILL);
const ROW_GHOST = cn(DIARY_ROW_GRID, DIARY_ROW_RADIUS, GHOST_FILL);
const LINE_TITLE_BAR = cn(GHOST, 'h-3 w-1/3');
const LINE_RUNTIME_BAR = cn(GHOST, 'ml-auto h-3 w-8');
const POSTER_GHOST = cn(DIARY_POSTER, 'block', GHOST_FILL);
/** The card's lines at their own heights (28 and 24; 24 and 24 on a phone) */
const TITLE_LINE = cn('flex h-7 items-center max-md:h-6', DIARY_ROW_TITLE_CELL);
const META_LINE = cn('flex h-6 items-center gap-2', DIARY_ROW_META_CELL);
const TITLE_BAR = cn(GHOST, 'h-4 w-2/5 max-md:h-3.5 max-md:w-3/5');
const BADGE_BAR = cn(GHOST, 'h-[22px] w-[54px]');
const META_BAR = cn(GHOST, 'h-3 w-[22%] max-md:w-2/5');
const RUNTIME_BAR = cn(
  GHOST,
  'h-5 w-14 max-md:h-3.5 max-md:w-10',
  DIARY_ROW_END_CELL,
);
/**
 * Below `lg`, the header's pills: Came from's (90px) and Jump's (74px), 8px
 * apart, as the month header lays them out
 */
const PILL_GHOSTS = 'ml-auto flex gap-2 lg:hidden';
const CAME_FROM_GHOST = cn('h-[30px] w-[90px] rounded-full', GHOST_FILL);
const JUMP_GHOST = cn('h-[30px] w-[74px] rounded-full', GHOST_FILL);

/** A card's head: poster, the show's and the code's lines, the runtime (the slot stays empty) */
function GhostHead({ className }: Readonly<{ className: string }>) {
  return (
    <span className={className}>
      <span className={POSTER_GHOST} />
      <span className={DIARY_ROW_TEXT}>
        <span className={TITLE_LINE}>
          <span className={TITLE_BAR} />
        </span>
        <span className={META_LINE}>
          <span className={BADGE_BAR} />
          <span className={META_BAR} />
        </span>
      </span>
      <span className={RUNTIME_BAR} />
    </span>
  );
}

/** A card: its head, and a run's lines under it */
function GhostRow({ lines }: Readonly<{ lines: number }>) {
  if (lines === 0) {
    return <GhostHead className={ROW_GHOST} />;
  }
  return (
    <span className={CARD_GHOST}>
      <GhostHead className={DIARY_ROW_GRID} />
      <span className={DIARY_RUN}>
        <span className={DIARY_RUN_LIST}>
          {Array.from({ length: lines }, (_, index) => (
            <span className={DIARY_RUN_LINE} key={index}>
              <span className={BADGE_BAR} />
              <span className={LINE_TITLE_BAR} />
              <span className={LINE_RUNTIME_BAR} />
            </span>
          ))}
        </span>
      </span>
    </span>
  );
}

const DAY_NUMBER_GHOST = cn(GHOST, 'h-[26px] w-8');

const DAY_NAME_GHOST = cn(GHOST, 'h-2.5 w-7');

const MONTH_COUNT_GHOST = cn(GHOST, 'h-3 w-30');

const MONTH_TITLE_GHOST = cn(GHOST, 'h-5 w-40');

/**
 * History before its first page: a month header and six days with one or
 * two rows each (one a run with its lines), in the diary's own boxes; the ghosts share the loading
 * pulse.
 */
export default function DiarySkeleton() {
  return (
    <div
      aria-hidden="true"
      className="animate-ghost"
      data-placeholder="history-diary"
    >
      <div className={DIARY_MONTH}>
        <div className={DIARY_MONTH_HEADER}>
          <span className="flex h-6 items-center">
            <span className={MONTH_TITLE_GHOST} />
          </span>
          <span className="h-0.5 flex-1 rounded-2 bg-white/8 max-md:hidden" />
          <span className="flex h-5 items-center max-md:order-last max-md:basis-full">
            <span className={MONTH_COUNT_GHOST} />
          </span>
          <span className={PILL_GHOSTS}>
            <span className={CAME_FROM_GHOST} />
            <span className={JUMP_GHOST} />
          </span>
        </div>
        {DAYS.map((rows, day) => (
          <div className={DIARY_DAY} key={day}>
            <span className="flex flex-col items-start gap-1.5 pt-1">
              <span className={DAY_NAME_GHOST} />
              <span className={DAY_NUMBER_GHOST} />
            </span>
            <span className={DIARY_ROWS}>
              {rows.map((lines, index) => (
                <GhostRow key={index} lines={lines} />
              ))}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
