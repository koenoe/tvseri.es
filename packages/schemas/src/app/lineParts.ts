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
