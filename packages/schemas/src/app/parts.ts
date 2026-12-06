import * as v from 'valibot';

/**
 * Pieces several app answers share. Every object is strict: a server test
 * fails on a key the schema doesn't name, while the app ignores keys it
 * doesn't know. A kind is a picklist, never a variant, so a kind a later
 * server adds is an unknown value the app skips (`isAdditive`).
 */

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
  seasonNumber: v.number(),
  /** TMDB's still URL, '' without one */
  still: v.string(),
  title: v.string(),
});
