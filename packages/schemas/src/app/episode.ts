import * as v from 'valibot';

import {
  AppEpisodeMarkSchema,
  AppPersonSchema,
  AppRecordSchema,
} from './parts';

const EpisodeRefSchema = v.strictObject({
  episodeNumber: v.number(),
  seasonNumber: v.number(),
});

/**
 * `GET /api/app/series/:id/seasons/:season/episodes/:episode` (for
 * everyone) and `…/me` (with the viewer's record): the episode sheet, as the web's modal draws it: its facts, the viewer's record, the
 * ‹ › neighbours and the credits roll (people as text until Person).
 */
export const AppEpisodeSchema = v.strictObject({
  /** `YYYY-MM-DD`, '' without a date */
  airDate: v.string(),
  /** "Jun 26, 2024", '' without a date */
  airDateText: v.string(),
  /** "S03E05" */
  code: v.string(),
  /** The roll in its order: Directed by, Written by, Guest starring, Starring, the rest */
  credits: v.array(
    v.strictObject({
      people: v.array(AppPersonSchema),
      /** "Directed by", "Guest starring" */
      role: v.string(),
    }),
  ),
  description: v.string(),
  episodeNumber: v.number(),
  mark: AppEpisodeMarkSchema,
  /** The episode after it across seasons (specials among themselves); null at the end */
  next: v.nullable(EpisodeRefSchema),
  /** "Episode 5 of 10" */
  position: v.string(),
  previous: v.nullable(EpisodeRefSchema),
  /** IMDb's rating: "8.4 IMDb", or "No rating" greyed out */
  rating: v.strictObject({ rated: v.boolean(), text: v.string() }),
  /** What the viewer did with it ("Not watched yet" for nothing): `…/me` only, null for everyone's */
  record: v.nullable(AppRecordSchema),
  /** "28m", '' when unknown */
  runtime: v.string(),
  /** "Season 3", "Specials" */
  season: v.string(),
  seasonNumber: v.number(),
  still: v.string(),
  /** "Next up" under the record, or null */
  sub: v.nullable(v.string()),
  title: v.string(),
});

export type AppEpisode = v.InferOutput<typeof AppEpisodeSchema>;

/**
 * `GET /api/app/series/:id/credits`: the cast and crew sheet, everyone
 * once per section: the cast, then the crew in IMDb's sections.
 */
export const AppCreditsSchema = v.strictObject({
  cast: v.array(AppPersonSchema),
  /** "57 people" */
  count: v.string(),
  crew: v.array(
    v.strictObject({
      people: v.array(AppPersonSchema),
      /** "Created by", "Directed by", "Music by" */
      title: v.string(),
    }),
  ),
});

export type AppCredits = v.InferOutput<typeof AppCreditsSchema>;
