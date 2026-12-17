import * as v from 'valibot';

/**
 * A status line's pieces, shared by Connected apps' cards and Your
 * services' rows. Their own module: every schema a client bundle imports
 * runs where it lands, so Settings' answer takes these without the whole
 * of Connected apps'.
 */

export const ColourSchema = v.pipe(v.string(), v.regex(/^#[0-9a-f]{6}$/i));

/**
 * A moment the app words on its own clock: `prefix`, then the instant by
 * `formatMoment` in `style` (`contract/rules/relative-date`): `at` "today
 * at 21:14", `day` "Oct 2", `day-first` "Today, 21:14", `time-first`
 * "21:14 today"
 */
export const AppMomentSchema = v.strictObject({
  at: v.number(),
  prefix: v.string(),
  style: v.picklist(['at', 'day', 'day-first', 'time-first']),
});

/** A share of the brand mixed into the ground, 0 to 1 */
const MixSchema = v.pipe(v.number(), v.minValue(0), v.maxValue(1));

/**
 * A brand's colours as values (`ConnectedService.colours`), with its pass's
 * glows: `lit` in the top-left corner, `lit2` at the bottom right, each the
 * most the ground takes while its lines keep 4.5:1 (`litOf`)
 */
export const AppBrandColoursSchema = v.strictObject({
  brand: ColourSchema,
  ground: ColourSchema,
  lit: MixSchema,
  lit2: MixSchema,
  pill: v.strictObject({ fill: ColourSchema, ink: ColourSchema }),
});

export type AppBrandColours = v.InferOutput<typeof AppBrandColoursSchema>;

/** A series' poster in a pass's row of them, newest first */
export const AppPassPosterSchema = v.strictObject({
  poster: v.nullable(v.string()),
  seriesId: v.number(),
  title: v.string(),
});
