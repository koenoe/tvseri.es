import type { CSSProperties } from 'react';

import { TextGhost } from '@/components/ui/ghost/ghosts';
import { GHOST_FILL } from '@/components/ui/row/RowGhosts';
import cn from '@/lib/cn';
import { SETUP_COPY } from '@/lib/welcome/copy';

import {
  ADDRESS_CHECK,
  ADDRESS_COLUMN,
  ADDRESS_HANDLE,
  ADDRESS_NOTE,
  ADDRESS_PILL,
  ADDRESS_PREFIX,
  FAN_CENTER,
  FAN_FRAME,
  FAN_LEFT,
  FAN_POSTER,
  FAN_RIGHT,
  FAN_SLOT,
  HISTORY_HOME,
  HISTORY_ROW,
  HISTORY_STACK,
  HISTORY_STACKED,
  STAGE_GRID,
  STAGE_TILE,
  WIRE,
  WIRE_ARROW,
  WIRE_DOT,
  WIRE_DOT_COUNT,
  WIRE_DOTS,
} from './setupStage';

/**
 * Shapes that overlap (the fan's posters, the history stack) are solid in a
 * group faded to `GHOST_FILL`'s 5%: the group is composited once, so an
 * overlap doesn't draw twice as bright
 */
const OVERLAP_GROUP = 'opacity-5';
const SOLID = 'bg-white';

/** Each step's art shows on its own step only (`data-setup` names the next one) */
const GRID = cn(STAGE_GRID, 'hidden [html[data-setup=services]_&]:grid');
const FAN = cn(
  FAN_FRAME,
  OVERLAP_GROUP,
  'hidden [html[data-setup=watched]_&]:flex [html[data-setup=watching]_&]:flex',
);
const ADDRESS = cn(ADDRESS_COLUMN, 'hidden [html[data-setup=username]_&]:flex');
const HISTORY = cn(HISTORY_ROW, 'hidden [html[data-setup=history]_&]:flex');

const TILE = cn(STAGE_TILE, GHOST_FILL);
const TILES = [0, 1, 2, 3, 4, 5] as const;
const POSTER_LEFT = cn(FAN_POSTER, FAN_LEFT, SOLID);
const POSTER_RIGHT = cn(FAN_POSTER, FAN_RIGHT, SOLID);
const POSTER_CENTER = cn(FAN_POSTER, FAN_CENTER, SOLID);
/** The pill's words keep its width, unseen */
const PILL = cn(ADDRESS_PILL, GHOST_FILL, 'text-transparent select-none');
const CHECK = cn(ADDRESS_CHECK, GHOST_FILL);
const STACK = cn(HISTORY_STACK, OVERLAP_GROUP);
const STACK_TILE = cn(STAGE_TILE, SOLID);
const DOT = cn(WIRE_DOT, GHOST_FILL);
const DOTS = Array.from({ length: WIRE_DOT_COUNT }, (_, index) => index);
const ARROW = cn('block rounded-4', GHOST_FILL);
const ARROW_BOX: CSSProperties = { height: WIRE_ARROW, width: WIRE_ARROW };
const HOME = cn(HISTORY_HOME, GHOST_FILL);

/**
 * Finish setting up's art before it streams in: each step's own shapes (the
 * services' logo grid, the posters fanned out, the address pill, the history
 * stack and its wire), from the art's own geometry (`setupStage.ts`), shown
 * on the step `data-setup` names. Inside the card's `SETUP_STAGE`.
 */
export default function SetupStageGhost() {
  return (
    <>
      <div className={GRID} data-stage-ghost="services">
        {TILES.map((key) => (
          <span className={TILE} key={key} />
        ))}
      </div>

      <div className={FAN} data-stage-ghost="fan">
        <span className={POSTER_LEFT} data-placeholder={FAN_SLOT.left} />
        <span className={POSTER_RIGHT} data-placeholder={FAN_SLOT.right} />
        <span className={POSTER_CENTER} data-placeholder={FAN_SLOT.center} />
      </div>

      <div className={ADDRESS} data-stage-ghost="username">
        <span className={PILL}>
          <span className={ADDRESS_PREFIX}>{SETUP_COPY.preview.address}</span>
          <span className={ADDRESS_HANDLE}>{SETUP_COPY.preview.you}</span>
          <span className={CHECK} />
        </span>
        <TextGhost as="span" className={ADDRESS_NOTE}>
          {SETUP_COPY.preview.available}
        </TextGhost>
      </div>

      <div className={HISTORY} data-stage-ghost="history">
        <span className={STACK}>
          {HISTORY_STACKED.map((place) => (
            <span className={place} key={place}>
              <span className={STACK_TILE} />
            </span>
          ))}
        </span>
        <span className={WIRE}>
          <span className={WIRE_DOTS}>
            {DOTS.map((key) => (
              <span className={DOT} key={key} />
            ))}
          </span>
          <span className={ARROW} style={ARROW_BOX} />
        </span>
        <span className={HOME} />
      </div>
    </>
  );
}
