/**
 * A poster deck's lead lifting under the pointer (the calendar's day stack,
 * Pick one's deck), on the DeckFan spring's curve but in 150ms: a CSS
 * transition on `translate` / `rotate` / `scale`, so it retargets as the
 * pointer moves on and never fights a Motion `transform` on the same card.
 * Each place writes its own `group-…:` lift classes (Tailwind needs them
 * literal): the lead goes up 3px and to 104%.
 */
export const POSTER_LIFT_MOVE =
  'transition-[translate,rotate,scale] duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none';

/**
 * The same lift as an inline `transition` value, for a card that sets its
 * own inline transform and transition (Home's Pick one deck at rest)
 */
export const POSTER_LIFT_TRANSITION =
  'translate 150ms cubic-bezier(0.2,0.8,0.2,1), scale 150ms cubic-bezier(0.2,0.8,0.2,1)';
