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
 * "21:14 today", `on-day` a day on either side of now, "tomorrow", "on
 * Monday", "on October 27"
 */
export const AppMomentSchema = v.strictObject({
  at: v.number(),
  prefix: v.string(),
  style: v.picklist(['at', 'day', 'day-first', 'on-day', 'time-first']),
});

/** A share of the brand mixed into the ground, 0 to 1 */
const MixSchema = v.pipe(v.number(), v.minValue(0), v.maxValue(1));

/**
 * One more light over a pass's ground, from its top left corner: an ellipse
 * of these radii in points. Plex's only: gold mixed evenly into a dark
 * ground turns brown, so its bright part sits behind the logo.
 */
const AppPassGlowSchema = v.strictObject({
  height: v.number(),
  stops: v.array(
    v.strictObject({ at: MixSchema, colour: ColourSchema, opacity: MixSchema }),
  ),
  width: v.number(),
});

/**
 * What an opened pass stands on, over the whole screen: `ground`, under the
 * brand at `wash` (top, bottom), under the brand at `halo` (behind the
 * pass, then halfway out, then nothing); and the blocks under the pass, one
 * `colour` at `fill`, their rim at `rim`
 */
const AppOpenedPassSchema = v.strictObject({
  block: v.strictObject({
    colour: ColourSchema,
    fill: MixSchema,
    rim: MixSchema,
  }),
  ground: ColourSchema,
  halo: v.tuple([MixSchema, MixSchema]),
  wash: v.tuple([MixSchema, MixSchema]),
});

/**
 * A brand's colours as values (`ConnectedService.colours`), with its pass's
 * glows: `lit` in the top-left corner, `lit2` at the bottom right, each the
 * most the ground takes while its lines keep 4.5:1 (`litOf`)
 */
export const AppBrandColoursSchema = v.strictObject({
  brand: ColourSchema,
  /** Drawn over the other lights; null for all but Plex */
  glow: v.nullable(AppPassGlowSchema),
  ground: ColourSchema,
  lit: MixSchema,
  lit2: MixSchema,
  opened: AppOpenedPassSchema,
  pill: v.strictObject({ fill: ColourSchema, ink: ColourSchema }),
});

export type AppBrandColours = v.InferOutput<typeof AppBrandColoursSchema>;

/** A series' poster in a pass's row of them, newest first */
export const AppPassPosterSchema = v.strictObject({
  poster: v.nullable(v.string()),
  seriesId: v.number(),
  title: v.string(),
});

/**
 * A pass's dot, and its service's row in Your services: a ring (`none`), a
 * dashed ring (`wait`), the brand's dot (`receiving`), a pause (`paused`), a
 * short bar (`dash`, can't connect here), the dot pulsing (`running`, a run
 * under way) and the fault's mark (`need`: signed out, a refused Plex URL);
 * one rule, `passDot`
 */
export const AppPassDotSchema = v.picklist([
  'dash',
  'need',
  'none',
  'paused',
  'receiving',
  'running',
  'wait',
]);
