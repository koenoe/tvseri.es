import {
  actionAt,
  BLOCK_RISE,
  barAt,
  blockAt,
  dropAt,
  textAt,
  uncutAt,
} from './flight';
import { HEAD, type Parts, type Sheet } from './sheet';

/** What a pass reaches under the one in front of it, and its stop short of the stack's end */
const TUCK = 22;
/** The bar (44) and the air under it (20) */
export const BAR = 64;
/** The panel and the gap before it, from 1280 */
const PANEL = 532 + 32;
/** How much of the panel's slide its content takes back, so it is uncovered */
const COUNTER = 0.82;
/** The open one sticks out of the list */
const OUT = 12;
/** The shadow's room around a clipped pass */
const SHADE = 40;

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
    parts.blocks.forEach((block, index) => {
      const shown = blockAt(o.x, index);
      fade(block, shown);
      move(block, 0, (1 - shown) * BLOCK_RISE);
    });
    drawHead(parts, o.x);
  }
};

/** From 1280: the page slides in beside a list that stays */
export const drawWide = ({
  beside,
  follows,
  places,
  sheets,
}: Readonly<{
  /** Under the panel: gone while one is open, or it shows past its round corners */
  beside: ReadonlyArray<HTMLElement>;
  follows: ReadonlyArray<HTMLElement>;
  places: ReadonlyArray<HTMLElement>;
  sheets: ReadonlyArray<Sheet>;
}>) => {
  sheets.forEach(({ o, parts }, index) => {
    const away = 1 - o.x;
    move(parts.mover, -away * PANEL, 0);
    move(parts.inner, away * PANEL * COUNTER, 0);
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
  const cuts = new Map<HTMLElement, number>();
  for (const { cut, parts, picked } of sheets) {
    move(parts.place, OUT * picked.x, 0);
    drawHead(parts, picked.x);
    if (parts.place === last) {
      shut = picked.x * cut;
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
    move(element, 0, -shut);
  }
};
