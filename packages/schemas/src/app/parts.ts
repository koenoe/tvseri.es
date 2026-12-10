import * as v from 'valibot';

import { RestoreWhenSchema } from '../marking';
import { WatchSourceSchema } from '../watch-source';

/**
 * Pieces several app answers share. Every object is strict: a server test
 * fails on a key the schema doesn't name, while the app ignores keys it
 * doesn't know. A kind is a picklist, never a variant, so a kind a later
 * server adds is an unknown value the app skips (`isAdditive`).
 */

/**
 * An icon both apps draw by name: the web's glyph of that name
 * (`calendarGlyph`), the app's at its size (`calendar13`). A picklist: an
 * icon a later server adds is one the app draws the text without
 */
export const AppIconSchema = v.picklist([
  'briefcase',
  'calendar',
  'clock',
  'eye',
  'flag',
  'globe',
  'language',
  'network',
  'onAir',
  'pin',
  'rule',
  'season',
  'star',
  'tag',
  'trending',
  'user',
  'users',
  'variantBuilding',
  'variantBurst',
  'variantFilmStrip',
  'variantHourglass',
  'variantT',
  'variantTv',
]);

export type AppIcon = v.InferOutput<typeof AppIconSchema>;

/**
 * One fact of a meta line with its kind and its icon: `date` ("2025", "Wed
 * Nov 11", "Dec 2"), `seasons` ("5 seasons", and a release or premiere's
 * "Full season", "Season 4"), `genres` ("Comedy", "Comedy, Drama"). The
 * app draws `icon`; a kind a later server adds still carries one
 */
export const AppFactSchema = v.strictObject({
  /** The icon the line draws it with, by name */
  icon: AppIconSchema,
  kind: v.picklist([
    'date',
    'genres',
    'keyword',
    'network',
    'recommendation',
    'seasons',
  ]),
  text: v.string(),
});

/** A person as a list draws them: face, name, the role or character */
export const AppPersonSchema = v.strictObject({
  id: v.number(),
  /** TMDB's profile URL, '' without one */
  image: v.string(),
  name: v.string(),
  /** The character, "Creator" or the jobs ("Director · 3 episodes"); '' for none */
  role: v.string(),
});

/** One episode's state, as the wall, the season line and the facts draw it */
export const AppEpisodeMarkSchema = v.picklist([
  'next',
  'open',
  'skipped',
  'unaired',
  'unknown',
  'watched',
]);

/** Where a watch from elsewhere came from (Plex, Netflix sync, Imported CSV) */
export const AppRecordSourceSchema = v.strictObject({
  /** The source, as History's Came from names it and `?from=` filters by */
  id: WatchSourceSchema,
  /** "Netflix sync", "Plex", "Imported CSV" */
  label: v.string(),
  /** TMDB square logo URL; null for CSV */
  logo: v.nullable(v.string()),
  /** "Netflix", "Plex", "Imported CSV" */
  name: v.string(),
});

/**
 * The service a series streams, rents or buys on, in a region (`pickWhere`).
 * `yours`: one of the viewer's own services; `rent` / `buy`: dimmed.
 */
export const AppProviderSchema = v.strictObject({
  kind: v.picklist(['buy', 'rent', 'stream', 'yours']),
  /** The tile's spoken name and tooltip: "Disney+", "On your Paramount+" */
  label: v.string(),
  /** TMDB's square logo URL */
  logo: v.string(),
  /** The service, plans folded: "Netflix", not "Netflix Standard with Ads" */
  name: v.string(),
});

/**
 * What the viewer did with an episode, in words. A dated watch says when
 * with `{when}`, the relative day the app words itself from `at` by the
 * shared rule (`contract/rules/relative-date/formatWhen.json`, lower case:
 * "Watched {when}" reads "Watched yesterday"); every other record has no
 * `at` and its words are whole ("Skipped").
 */
export const AppRecordSchema = v.strictObject({
  /** Epoch ms of the watch, for `{when}`; null when the words are whole */
  at: v.nullable(v.number()),
  /** The record to post back (`mark-episodes`) to restore it as it was; null unless watched */
  restore: v.nullable(RestoreWhenSchema),
  /** Watch source when marked elsewhere (Plex, Netflix sync, CSV); null when marked here */
  source: v.nullable(AppRecordSourceSchema),
  text: v.string(),
});

/**
 * A season's state in the season menu, as its colour: `done` the eye
 * (watched), `pink` the airing day or the announced year, `default` the rest
 */
export const AppSeasonToneSchema = v.picklist(['default', 'done', 'pink']);

/** An episode as a tile or row of the wall draws it */
export const AppEpisodeTileSchema = v.strictObject({
  /** `YYYY-MM-DD` or '': an upcoming tile's countdown is the app's (`formatCountdown`) */
  airDate: v.string(),
  /** "Jun 26, 2024", '' without a date */
  airDateText: v.string(),
  /** "S03E05" */
  code: v.string(),
  /** The overview, two lines on a tile; '' without one */
  description: v.string(),
  episodeNumber: v.number(),
  mark: AppEpisodeMarkSchema,
  /** The viewer's record (watched, skipped); null for the rest */
  record: v.nullable(AppRecordSchema),
  /** "28m", '' when unknown */
  runtime: v.string(),
  /** The minutes `runtime` words, 0 when unknown: what a total adds up */
  runtimeMinutes: v.number(),
  seasonNumber: v.number(),
  /** TMDB's still URL, '' without one */
  still: v.string(),
  title: v.string(),
});
