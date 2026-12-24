import {
  actionAt,
  BLOCK_RISE,
  barAt,
  blockAt,
  copyAt,
  dropAt,
  footAt,
  haloAt,
  panelAt,
  textAt,
  uncutAt,
} from './flight';
import { HEAD, type Parts, ROOM, type Sheet, type Way } from './sheet';

/** What a pass reaches under the one in front of it, and its stop short of the stack's end */
const TUCK = 22;
/** The bar (44) and the air under it (20) */
export const BAR = 64;
/** The open one sticks out of the list */
const OUT = 12;
/** The shadow's room around a clipped pass */
const SHADE = 40;
/** Nothing but the pass is in the panel's page yet, with `barAt` and `blockAt` */
const ALONE = 0.35;

const move = (element: HTMLElement | null, x: number, y: number) => {
  if (element) {
    element.style.transform = `translate3d(${x}px,${y}px,0)`;
  }
};
const fade = (element: HTMLElement | null, opacity: number) => {
  if (element) {
    element.style.opacity = `${opacity}`;
  }
};

/** The blocks come up one after another; `there`: how much of them there may be */
const drawBlocks = ({ blocks }: Parts, o: number, there = 1) => {
  blocks.forEach((block, index) => {
    const shown = blockAt(o, index);
    fade(block, shown * there);
    move(block, 0, (1 - shown) * BLOCK_RISE);
  });
};

/** The head's button leaves, and its status goes back to the last sync */
const drawHead = ({ action, calm, cue }: Parts, o: number) => {
  fade(action, actionAt(o));
  if (action) {
    action.style.visibility = o > 0.4 ? 'hidden' : '';
  }
  if (calm && cue) {
    fade(cue, Math.max(0, 1 - o * 2));
    fade(calm, barAt(o));
  }
};

/** One scroll: the stack clears out as the opened pass goes to its place over it */
export const drawNarrow = ({
  barY,
  edge,
  fades,
  openY,
  places,
  sheets,
}: Readonly<{
  barY: number;
  edge: number;
  fades: ReadonlyArray<HTMLElement>;
  openY: number;
  places: ReadonlyArray<HTMLElement>;
  sheets: ReadonlyArray<Sheet>;
}>) => {
  const furthest = Math.max(0, ...sheets.map(({ o }) => o.x));
  places.forEach((place, index) => {
    const rest = index * HEAD;
    let y = 0;
    let own: Sheet | null = null;
    for (const sheet of sheets) {
      if (sheet.parts.place === place) {
        own = sheet;
      } else {
        y += dropAt(sheet.o.x) * (edge - rest + SHADE);
      }
    }
    if (!own) {
      move(place, 0, y);
      return;
    }
    const o = own.o.x;
    move(place, 0, y + (openY - rest - y) * o);
    // Taller than the stack's end: what stuck out comes into sight on the way
    const { over } = own;
    const out = uncutAt(o);
    place.style.clipPath =
      over > -TUCK && out < 1
        ? `inset(-${SHADE}px -${SHADE}px ${TUCK - out * (TUCK + over + SHADE * 2)}px)`
        : 'none';
  });
  for (const element of fades) {
    fade(element, textAt(furthest));
  }
  for (const { o, parts } of sheets) {
    move(parts.page, 0, openY - BAR);
    fade(parts.ground, o.x);
    fade(parts.bar, barAt(o.x));
    move(parts.bar, 0, barY);
    drawBlocks(parts, o.x);
    drawHead(parts, o.x);
  }
};

const between = (from: number, to: number, o: number) => from + (to - from) * o;

type Box = Readonly<{ foot: number; top: number }>;

/**
 * Where the ground lies in the window. From one pass to the next there's only
 * one: it goes from the one panel's height to the other's with the pass, or
 * the higher one stood behind a short one until the landing took it away
 */
const groundOf = (sheets: ReadonlyArray<Sheet>): Box | null =>
  sheets.reduce<Box | null>((box, { o, way }) => {
    if (!way) {
      return box;
    }
    const own = { foot: way.y + way.panel, top: way.y };
    return box
      ? {
          foot: between(box.foot, own.foot, o.x),
          top: between(box.top, own.top, o.x),
        }
      : own;
  }, null);

/** Stretched rather than cut, as it can also be higher than its own panel; the corners stay round */
const drawGround = ({ panel }: Parts, way: Way | null, ground: Box | null) => {
  if (!panel || !way || !ground || way.panel === 0) {
    return;
  }
  const by = (ground.foot - ground.top) / way.panel;
  panel.style.transform = `translate3d(0,${ground.top - way.y}px,0) scaleY(${by})`;
  panel.style.borderRadius = `${TUCK}px / ${TUCK / by}px`;
};

/**
 * The pass leaves its row, travels to its place in the panel and opens on
 * the way: it only translates, and its cut lets go of the rest of it. The
 * panel's page is cut to the panel, so the list stays in reach.
 */
const drawCopy = (
  { o: { x: o }, parts, picked, way }: Sheet,
  ground: Box | null,
) => {
  const { copy, halo, inner } = parts;
  const card = copy?.firstElementChild;
  if (!way || !ground || !copy || !inner || !(card instanceof HTMLElement)) {
    return;
  }
  const { height, row, width } = way;
  const x = between(row.left + OUT * picked.x, way.left, o);
  const y = between(row.top, way.top, o);
  move(copy, x - way.left, y - way.top);
  fade(copy, copyAt(o));
  const side = (width - row.width) * (1 - o);
  const foot = Math.max(0, height - row.height) * footAt(o);
  card.style.clipPath = `inset(0 ${side}px ${foot}px 0 round ${TUCK}px)`;
  // The page is cut wider than the panel for the pass: its light is not, and
  // ends where the ground does
  if (halo) {
    const [above, right, below, before] = way.halo;
    const lower = way.y + way.panel - ground.foot;
    halo.style.clipPath = `inset(${above}px ${right}px ${below + lower}px ${before}px round ${TUCK}px)`;
  }
  const left = Math.min(ROOM, ROOM + x - SHADE);
  // A short panel can end above the row it comes from
  const flown = o < 1 ? y + height - foot + SHADE : 0;
  const under = Math.max(ground.foot - way.y, flown) - way.panel;
  const over = Math.max(0, ground.top - way.y);
  inner.style.clipPath =
    o < ALONE
      ? `inset(${y - SHADE}px ${way.left + way.width - x - width + side - SHADE}px calc(100% - ${y + height - foot + SHADE}px) ${left}px)`
      : `inset(${over}px 0 ${-under}px ${left}px round ${TUCK}px)`;
};

/** From 1280: the pass flies into a panel beside a list that stays */
export const drawWide = ({
  beside,
  follows,
  places,
  sheets,
}: Readonly<{
  /** Under the panel */
  beside: ReadonlyArray<HTMLElement>;
  follows: ReadonlyArray<HTMLElement>;
  places: ReadonlyArray<HTMLElement>;
  sheets: ReadonlyArray<Sheet>;
}>) => {
  const ground = groundOf(sheets);
  sheets.forEach((sheet, index) => {
    const { o, parts, way } = sheet;
    // The next one comes over it: its pass waits there, its words make room
    const over = Math.max(0, ...sheets.slice(index + 1).map((s) => s.o.x));
    drawCopy(sheet, ground);
    drawGround(parts, way, ground);
    drawBlocks(parts, o.x, textAt(over));
    fade(parts.bar, barAt(o.x) * textAt(over));
    fade(parts.halo, haloAt(o.x));
    fade(parts.panel, panelAt(o.x));
    if (parts.page) {
      parts.page.style.zIndex = `${index + 2}`;
    }
  });
  const furthest = Math.max(0, ...sheets.map(({ o }) => o.x));
  for (const element of beside) {
    fade(element, textAt(furthest));
  }
  const last = places.at(-1);
  let shut = 0;
  let up = 0;
  const cuts = new Map<HTMLElement, number>();
  for (const { cut, parts, picked } of sheets) {
    move(parts.place, OUT * picked.x, 0);
    drawHead(parts, picked.x);
    if (parts.place === last) {
      shut = picked.x * cut;
      // The stack ends a tuck under its last head (`pass.css`)
      up = picked.x * Math.max(0, cut - TUCK);
      cuts.set(parts.place, shut);
    } else if (picked.x > 0) {
      // Under the next ones already: gone before it sticks out much
      cuts.set(parts.place, TUCK + uncutAt(picked.x) * (cut - TUCK));
    }
  }
  // Its face is in the panel: it closes to its head, or its side would show
  // beside the ones under it. The last one takes what lies under the list up
  for (const place of places) {
    const cut = cuts.get(place);
    if (cut !== undefined) {
      const foot = place === last ? cut : Math.max(cut, shut + TUCK);
      place.style.clipPath = `inset(-${SHADE}px 0 ${foot}px 0 round 0 0 ${TUCK}px ${TUCK}px)`;
    } else {
      place.style.clipPath =
        shut === 0 ? '' : `inset(-${SHADE}px -${SHADE}px ${shut + TUCK}px)`;
    }
  }
  for (const element of follows) {
    move(element, 0, -up);
  }
};
