/**
 * The passes' springs (`passes-spec` §3), in their own module: only what
 * moves on them loads them, never every page that eases (`ease.ts`).
 */

/**
 * A spring as iOS names it (`.spring(response:dampingFraction:)`), so the
 * web and the app move on the same numbers: `response` is the period of the
 * undamped swing in seconds, `dampingFraction` 1 settles without overshoot.
 */
const springOf = (response: number, dampingFraction: number) => {
  const stiffness = ((2 * Math.PI) / response) ** 2;
  return {
    damping: dampingFraction * 2 * Math.sqrt(stiffness),
    mass: 1,
    stiffness,
    type: 'spring',
  } as const;
};

/**
 * `move` (0.30, 1.0): something moving from one place to another on screen,
 * interruptible (the wallet reordering, a series landing on a pass). About
 * 368ms; `--ease-move` in the passes' CSS is the same curve.
 */
export const MOVE_SPRING = springOf(0.3, 1);
export const MOVE_MS = 368;
/**
 * `move` as a CSS `linear()` curve over `MOVE_MS`, written out (`springEase`
 * draws it; its test keeps the two the same), so no page ships the maths
 */
export const MOVE_EASE_CSS =
  'linear(0, 0.085, 0.251, 0.424, 0.574, 0.693, 0.784, 0.85, 0.897, 0.93, 0.953, 0.969, 0.979, 0.986, 0.991, 0.994, 1)';

/** `hero` (0.44, 0.9): a pass issued, rising into its place. About 390ms */
export const HERO_SPRING = springOf(0.44, 0.9);
