import { DOT_PX, GAP_PX, PILL_PX } from './dotStyles';

/** At most this many dots show at once, at every width (about Apple TV's row) */
export const DOT_WINDOW = 8;

/** A dot's drawn size (px) */
const FULL = DOT_PX;

/** One dot and the gap after it */
const PITCH = DOT_PX + GAP_PX;

/** The dot at a window's edge with more beyond it, and the one next to it */
const EDGE = [4, 6] as const;

/**
 * Apple TV's page dots: which dots show and how big. Up to `DOT_WINDOW`,
 * all of them, full size. Past that, a window of `DOT_WINDOW` slides along
 * so `active` stays near its middle (resting against the start or the end
 * when it can't); on a side with more dots beyond it the outermost shown
 * dot is 4px and the next 6px, saying "there's more". `first` is the
 * window's first dot; `sizes` holds every dot's drawn size, 0 outside the
 * window.
 */
export function dotWindow(
  active: number,
  count: number,
): Readonly<{ first: number; sizes: ReadonlyArray<number> }> {
  const first = Math.min(
    Math.max(active - Math.floor(DOT_WINDOW / 2), 0),
    Math.max(count - DOT_WINDOW, 0),
  );
  const last = Math.min(first + DOT_WINDOW, count) - 1;
  const sizes = Array.from({ length: count }, (_, index) => {
    if (index < first || index > last) {
      return 0;
    }
    const fromStart = first > 0 ? index - first : Number.POSITIVE_INFINITY;
    const fromEnd = last < count - 1 ? last - index : Number.POSITIVE_INFINITY;
    return EDGE[Math.min(fromStart, fromEnd)] ?? FULL;
  });
  return { first, sizes };
}

/** Where a dot's box starts on the row (px from the first dot's left edge): the pill is wider */
export const slotStart = (index: number, current: number) =>
  index * PITCH + (index > current ? PILL_PX - DOT_PX : 0);

/** A dot's centre on the row (px from the first dot's left edge) */
export const dotCentre = (index: number, current: number) =>
  slotStart(index, current) + (index === current ? PILL_PX : DOT_PX) / 2;

/** The width of `count` dots in a row, the pill one of them */
export const stripWidth = (count: number) =>
  PILL_PX + Math.max(count - 1, 0) * PITCH;

/** The drawn row's width: the pill and the other dots shown */
export const dotsWidth = (count: number) =>
  stripWidth(Math.min(count, DOT_WINDOW));

/**
 * Where a dot is drawn on the row (px from the first dot's left edge): in
 * its slot, or, while it is the current one, hidden under the pill's middle
 * (it grows out of there when the pill moves on)
 */
export const dotLeft = (index: number, current: number) =>
  slotStart(index, current) + (index === current ? (PILL_PX - DOT_PX) / 2 : 0);

/** The shown dot (`sizes` > 0) nearest `x` (px from the first dot's left edge) */
export function nearestDot(
  x: number,
  current: number,
  sizes: ReadonlyArray<number>,
) {
  let best = current;
  let distance = Number.POSITIVE_INFINITY;
  sizes.forEach((size, index) => {
    const away = Math.abs(dotCentre(index, current) - x);
    if (size > 0 && away < distance) {
      best = index;
      distance = away;
    }
  });
  return best;
}

/** A drag of `dx` px along the row from the dot it started on: a dot per pitch, within the ends */
export const scrubTo = (start: number, dx: number, count: number) =>
  Math.min(Math.max(start + Math.round(dx / PITCH), 0), count - 1);

/** The dot a slider's key moves to (no wrapping: a slider stops at its ends); null for any other key */
export function stepTo(key: string, from: number, count: number) {
  switch (key) {
    case 'ArrowRight':
    case 'ArrowUp':
      return Math.min(from + 1, count - 1);
    case 'ArrowLeft':
    case 'ArrowDown':
      return Math.max(from - 1, 0);
    case 'Home':
      return 0;
    case 'End':
      return count - 1;
    default:
      return null;
  }
}
