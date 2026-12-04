/**
 * The profile Circle: `GET /me/circle/people` (the owner's view) and
 * `?include=watching` on `GET /user/:id/followers|following` (a visitor's).
 * The show page's Your circle: `GET /me/series/:id/circle` and `GET /me/circle-ids`.
 */

import * as v from 'valibot';

import type { LibraryOn } from './library-page';
import type { SharedShow, TasteLevel } from './profile-page';

/** What someone is watching now: their most recent In progress show they haven't stopped */
export const WatchingNowSchema = v.object({
  seriesId: v.number(),
  slug: v.string(),
  title: v.string(),
});

export type WatchingNow = v.InferOutput<typeof WatchingNowSchema>;

/** The six compatibility levels, weakest first */
export const TASTE_LEVELS = [
  'very-low',
  'low',
  'medium',
  'high',
  'very-high',
  'super',
] as const satisfies ReadonlyArray<TasteLevel>;

const SHARED_RELATIONS = [
  'both-favourite',
  'both-stopped',
  'both-finished',
  'both-watching',
] as const satisfies ReadonlyArray<SharedShow['relation']>;

/** The same match as `/user/:id/match` (weights and levels), without the facts work */
export const CircleMatchSchema = v.object({
  /** null: "No level yet" (fewer than 5 shared) */
  level: v.nullable(v.picklist(TASTE_LEVELS)),
  sharedCount: v.number(),
  /** At most 3, strongest first: the proof line's titles (from the lists, no TMDB) */
  sharedShows: v.array(
    v.object({
      id: v.number(),
      relation: v.picklist(SHARED_RELATIONS),
      title: v.string(),
    }),
  ),
});

export type CircleMatch = v.InferOutput<typeof CircleMatchSchema>;

export const CircleRowSchema = v.object({
  /** You follow them */
  following: v.boolean(),
  /** They follow you */
  followsYou: v.boolean(),
  id: v.string(),
  match: CircleMatchSchema,
  username: v.string(),
  /** null: "Not watching anything right now" */
  watching: v.nullable(WatchingNowSchema),
});

export type CircleRow = v.InferOutput<typeof CircleRowSchema>;

/** `GET /me/circle/people` */
export const CirclePeopleSchema = v.object({
  /** Rows were left out: more than 100 people (following first) */
  capped: v.boolean(),
  /** The user's counters (at least the rows read) */
  followerCount: v.number(),
  /** People who follow you that you don't follow back, newest follow first ("Follow back") */
  followers: v.array(CircleRowSchema),
  /** Best match first (score, then username); "No level yet" last */
  following: v.array(CircleRowSchema),
  followingCount: v.number(),
});

export type CirclePeople = v.InferOutput<typeof CirclePeopleSchema>;

/** `?include=watching` on the follow lists: each item gains `watching` */
export const FollowIncludeSchema = v.picklist(['watching']);

/**
 * What someone you follow does with one show, strongest first, each read
 * off one of their shelves (`LibraryOn`): one state per person, their
 * strongest. A heart wins over a stop (they loved it); a stop wins over
 * finished (a caught-up stop) and over the watching it replaces.
 */
export const SERIES_CIRCLE_STATES = [
  { shelf: 'favourite', state: 'favourite' },
  { shelf: 'stopped', state: 'stopped' },
  { shelf: 'watching', state: 'watching' },
  { shelf: 'upToDate', state: 'up-to-date' },
  { shelf: 'finished', state: 'finished' },
  { shelf: 'watchlist', state: 'wants' },
] as const satisfies ReadonlyArray<
  Readonly<{ shelf: keyof LibraryOn; state: string }>
>;

export type SeriesCircleState = (typeof SERIES_CIRCLE_STATES)[number]['state'];

/** The states in their order, strongest first */
export const SERIES_CIRCLE_STATE_ORDER: ReadonlyArray<SeriesCircleState> =
  SERIES_CIRCLE_STATES.map(({ state }) => state);

export const SeriesCirclePersonSchema = v.object({
  id: v.string(),
  /** null: "No level yet" (fewer than 5 shared) */
  level: v.nullable(v.picklist(TASTE_LEVELS)),
  sharedCount: v.number(),
  state: v.picklist(SERIES_CIRCLE_STATE_ORDER),
  /**
   * A stop's season ("stopped after S1" at its last episode, "stopped in
   * S2" mid-season); only on `stopped`, absent when its place is unknown
   */
  stopped: v.optional(v.object({ after: v.boolean(), season: v.number() })),
  username: v.string(),
});

export type SeriesCirclePerson = v.InferOutput<typeof SeriesCirclePersonSchema>;

/**
 * `GET /me/series/:id/circle`: the people you follow who have the show,
 * closest taste match first (at most 20); empty for no one, or a viewer who
 * follows no one. `unavailable`: no circle snapshot yet (a first visit, or
 * a follow cleared it): the page shows nothing for it and asks for its
 * hint, whose read builds the snapshot, without correcting the hint.
 */
export const SeriesCircleSchema = v.union([
  v.object({ people: v.array(SeriesCirclePersonSchema) }),
  v.object({ unavailable: v.literal(true) }),
]);

export type SeriesCircle = v.InferOutput<typeof SeriesCircleSchema>;

/**
 * `GET /me/circle-ids`: every show the people you follow have in a state
 * the show page names (at most 5,000), for the pre-paint hint. Empty for a
 * viewer who follows no one.
 */
export const CircleIdsSchema = v.object({
  ids: v.array(v.number()),
});

export type CircleIds = v.InferOutput<typeof CircleIdsSchema>;
