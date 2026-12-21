/**
 * How a pass opens (`DESIGN.md`, Connected apps): one number per pass, 0 in
 * the stack and 1 open, on one spring. Everything that moves is a pure
 * function of it, so a movement can be caught, turned round or pointed at
 * another pass at any moment without a jump.
 */

/** Critically damped, response 0.42 s (`.spring(response: 0.42, dampingFraction: 1)`) */
const OMEGA = (2 * Math.PI) / 0.42;
/** Close enough to its end to stop: under half a pixel on any screen */
const NEAR = 0.0007;
const SLOW = 0.02;

export type Spring = Readonly<{
  /** Where it goes */
  to: number;
  /** Openings a second */
  v: number;
  x: number;
}>;

export const springAt = (x: number, to = x): Spring => ({ to, v: 0, x });

/** The spring `dt` seconds on, exact at any frame rate; at its end once near */
export function stepped({ to, v, x }: Spring, dt: number): Spring {
  const away = x - to;
  const pull = v + OMEGA * away;
  const fade = Math.exp(-OMEGA * dt);
  const next = to + (away + pull * dt) * fade;
  const speed = (v - OMEGA * pull * dt) * fade;
  return Math.abs(next - to) < NEAR && Math.abs(speed) < SLOW
    ? springAt(to)
    : { to, v: speed, x: next };
}

export const atRest = ({ to, v, x }: Spring) => x === to && v === 0;

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const smooth = (value: number) => {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
};

/** The other passes' way off the bottom edge: gone by 0.85 */
export const dropAt = (o: number) => clamp(o * 1.18);
/** The title, the words, what lies under the stack: gone by 0.42 */
export const textAt = (o: number) => clamp(1 - o * 2.4);
/** The head's own button, as its block is right below once open: gone by 0.33 */
export const actionAt = (o: number) => clamp(1 - o * 3);
/** The bar: in from half way */
export const barAt = (o: number) => clamp((o - 0.5) * 2);
/** A block under the pass: up 48 and in, one after another, five at most */
export const BLOCK_RISE = 48;
export const blockAt = (o: number, index: number) =>
  smooth((o - 0.35 - Math.min(index, 4) * 0.06) / 0.38);
/** What a pass taller than the stack's end kept hidden is out by 0.33; from
    1280 what hangs under the opened one's head is gone by then */
export const uncutAt = (o: number) => clamp(o * 3);

/** From 1280, the panel's ground: in where it stands */
export const panelAt = (o: number) => clamp(o * 1.15);
/** Its halo, once the pass is nearly over it */
export const haloAt = (o: number) => clamp((o - 0.7) * 3.4);
/** The pass that flies there: into its row only where the two lie as one */
export const copyAt = (o: number) => clamp(o * 200);
/** What a scrolled panel hides of it is out before it's over the list */
export const hiddenAt = (o: number) => clamp((o - 0.55) / 0.45);
/** How much of its height is still shut */
export const footAt = (o: number) => clamp(1 - o * 1.25);

/** Let go past this much of the way back, it closes */
const BACK = 0.38;
/** Where the finger's speed would have taken it, seconds ahead */
const AHEAD = 0.22;
/** Whether a pass let go at `x`, moving at `v`, goes back to the stack */
export const letsGo = (x: number, v: number) => x + v * AHEAD < 1 - BACK;
