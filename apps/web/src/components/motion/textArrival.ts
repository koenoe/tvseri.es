/**
 * Text arriving behind its picture: the picture comes first, then the text
 * rises 6px and fades in over 200ms, 80ms behind it: quick, as it plays on
 * every step of a deck. Reduced motion keeps the fade and drops the rise and
 * the wait (globals.css, `MotionProvider`). Class names stay literal so
 * Tailwind sees them.
 */

/**
 * On the layer that says whether its item is shown (`data-shown`): a deck's
 * layer, the accordion's slice. The text inside it takes `TEXT_ARRIVAL`.
 */
export const TEXT_ARRIVAL_GROUP = 'group/arrival';

/** The text inside a `TEXT_ARRIVAL_GROUP` layer */
export const TEXT_ARRIVAL =
  'transition-[opacity,translate] duration-200 group-data-[shown=false]/arrival:translate-y-1.5 group-data-[shown=false]/arrival:opacity-0 group-data-[shown=true]/arrival:delay-80';

/** The same, on text that is its own layer (it knows whether it is shown) */
export const textArrival = (shown: boolean) =>
  shown
    ? 'transition-[opacity,translate] duration-200 delay-80'
    : 'transition-[opacity,translate] duration-200 translate-y-1.5 opacity-0';
