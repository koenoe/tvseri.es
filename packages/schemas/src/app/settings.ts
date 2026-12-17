import * as v from 'valibot';

import { CountryCodeSchema } from '../user';
import { AppMomentSchema, ColourSchema } from './lineParts';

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
 * A row of Your services whose service can sync, or TMDB's Plex
 * (`RowSync`): its line under the name and its actions, decided here. A
 * service whose status didn't load has none: a plain row with ×
 */
const AppServiceSyncSchema = v.strictObject({
  /** The Connected apps card ↗ and Connect to sync open */
  card: v.string(),
  /** Connect to sync's words, while the service isn't linked */
  connect: v.nullable(v.string()),
  /** The row's service (`AppSettingsService.id`) */
  id: v.number(),
  /** Under the name, while linked */
  line: v.nullable(
    v.strictObject({
      /** The receiving dot's colour */
      brand: ColourSchema,
      /** Something for the member to fix: the warning red */
      danger: v.boolean(),
      /** The mark before the words, as a card's status line draws it */
      dot: v.picklist(['dash', 'none', 'paused', 'receiving', 'wait']),
      /** Worded after `text` on the app's clock; null for none */
      moment: v.nullable(AppMomentSchema),
      /** After the moment: " · manual sync", " · not on Where to watch in …" */
      tail: v.string(),
      text: v.string(),
    }),
  ),
  /** ↗'s name for VoiceOver ("Manage Netflix in Connected apps"), while linked */
  manage: v.nullable(v.string()),
  /** × shows: never for a linked service, whose card is where it goes */
  removable: v.boolean(),
});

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
 * `GET /api/app/me/watch-providers/sync`: Your services' rows that can
 * sync, apart from the services answer so the welcome never waits on the
 * viewer's links (the web's page streams them in after its list)
 */
export const AppSettingsServicesSyncSchema = v.strictObject({
  /**
   * Under the list while one of the member's services can sync
   * (`connection` set): `lead`, then `link` to Connected apps
   */
  note: v.strictObject({ lead: v.string(), link: v.string() }),
  /**
   * The rows of every service the services answer lists for the region
   * (the member's and the region's, so one just added has its row too)
   */
  rows: v.array(AppServiceSyncSchema),
});

export type AppSettingsServicesSync = v.InferOutput<
  typeof AppSettingsServicesSyncSchema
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
