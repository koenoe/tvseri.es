import * as v from 'valibot';

import { CountryCodeSchema } from '../user';

/**
 * Settings in the app, over the same API calls as the web's Settings. Strict,
 * like every app answer: fields are only ever added.
 */

/**
 * `GET /api/app/me/username-check?username=`: the hint under Profile's
 * username field for what the member typed, worded by the web's rule
 * (`usernameHint`): the saved one, a reserved one, the slug rule with a
 * suggestion, taken or available
 */
export const AppUsernameCheckSchema = v.strictObject({
  /** Save may send it (the API still checks) */
  canSave: v.boolean(),
  /** "tvseri.es/u/rae-rivers is available · your old link stops working" */
  message: v.string(),
  tone: v.picklist(['bad', 'neutral', 'ok']),
});

export type AppUsernameCheck = v.InferOutput<typeof AppUsernameCheckSchema>;

/** `PUT /api/app/me/region`: the region that decides services and dates */
export const AppRegionInputSchema = v.strictObject({
  region: CountryCodeSchema,
});

/** A streaming service, as Settings lists and saves it */
export const AppSettingsServiceSchema = v.strictObject({
  /**
   * The connectable service it is the same pick as (`pickedServiceOf`),
   * whatever its TMDB id: one picked under any id takes the others off the
   * region's list. Never set for a plan of one (Netflix with Ads), which is
   * its own pick
   */
  connection: v.nullable(v.string()),
  id: v.number(),
  logo: v.string(),
  name: v.string(),
});

export type AppSettingsService = v.InferOutput<typeof AppSettingsServiceSchema>;

/**
 * `GET /api/app/me/watch-providers`, and `PUT /api/app/me/region`'s answer:
 * Settings' Streaming services, worded as the web's
 */
export const AppSettingsServicesSchema = v.strictObject({
  /** Every country to pick from, by name, as the web's list */
  countries: v.array(v.strictObject({ code: v.string(), name: v.string() })),
  /** The region's services in TMDB's order: stores and aggregators left out */
  providers: v.array(AppSettingsServiceSchema),
  region: v.strictObject({
    /**
     * The member chose it (saved, and not where the phone is); false when
     * it was detected: what the line and the welcome's origin say
     */
    chosen: v.boolean(),
    code: CountryCodeSchema,
    /** "the United Kingdom": its name inside a sentence */
    inSentence: v.string(),
    /** "Detected from your location · decides which services and release dates you see" */
    line: v.string(),
    /** "United Kingdom" */
    name: v.string(),
  }),
  /** The member's services, in their order */
  selected: v.array(AppSettingsServiceSchema),
});

export type AppSettingsServices = v.InferOutput<
  typeof AppSettingsServicesSchema
>;

/**
 * `GET /api/app/me/counts`: the numbers Settings shows (the hero's watched
 * series, Your data's four tiles), as the web's Settings reads them. A read
 * that failed is null: that number shows as a dash, the rest still show.
 */
export const AppSettingsCountsSchema = v.strictObject({
  episodes: v.nullable(v.number()),
  /** The year of the first dated mark */
  firstMarkYear: v.nullable(v.number()),
  /** All-time watch time, in whole hours */
  hours: v.nullable(v.number()),
  /** Series watched anything of: finished, up to date or in progress */
  series: v.nullable(v.number()),
});

export type AppSettingsCounts = v.InferOutput<typeof AppSettingsCountsSchema>;
