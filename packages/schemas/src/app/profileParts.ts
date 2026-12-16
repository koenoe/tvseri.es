import * as v from 'valibot';

import { AppFactSchema, AppIconSchema } from './parts';

export const AppProfileProviderIconSchema = v.strictObject({
  logo: v.string(),
  name: v.string(),
});

export const AppProfileIdentitySchema = v.strictObject({
  /**
   * The four counts didn't load: they are 0, and the identity says "Counts
   * unavailable right now" instead of "No episodes yet" (`IdentityMeta`)
   */
  countsFailed: v.boolean(),
  createdAt: v.string(),
  episodesCount: v.number(),
  finishedCount: v.number(),
  followersCount: v.number(),
  /**
   * Whether the viewer follows them. null on your own profile, and on
   * someone else's when the follow state didn't load: Follow is then off,
   * "Follow, unavailable right now" (`ProfileAction`), never a guess
   */
  following: v.nullable(v.boolean()),
  followingCount: v.number(),
  followsYou: v.boolean(),
  id: v.string(),
  isDayZero: v.boolean(),
  isOwner: v.boolean(),
  username: v.string(),
  watchesOn: v.array(AppProfileProviderIconSchema),
  watchesOnExtra: v.number(),
});

export const AppProfileRelationKindSchema = v.picklist([
  'both-love',
  'both-stopped',
  'new',
  'seen',
  'watching',
  'watchlist',
]);

const AppContinueNextToAirSchema = v.strictObject({
  airDate: v.string(),
  episode: v.number(),
  season: v.number(),
});

/**
 * One fact of an Up next card's facts line, worded and ordered by the
 * server (`ownerFacts`): "Aired Oct 2026", "58m", "Latest episode", "Next
 * Tue Nov 17", "Next season TBA", "4 left · 3h 52m"
 */
export const AppUpNextFactSchema = v.strictObject({
  /** The one fact the line draws in the highlight colour */
  highlight: v.boolean(),
  icon: AppIconSchema,
  kind: v.picklist(['aired', 'finale', 'latest', 'left', 'next', 'runtime']),
  text: v.string(),
  /** Drawn only where the line is wide; a phone leaves it out */
  wideOnly: v.boolean(),
});

export const AppContinueItemSchema = v.strictObject({
  /** `YYYY-MM-DD` of this next episode's air date, '' if unknown */
  airDate: v.string(),
  airedCount: v.number(),
  /** Where airing stops in the season, 0-100 (100 when all aired) */
  airedPercent: v.number(),
  /** `YYYY-MM-DD` when a waited weekly season drops in full; null otherwise */
  allOutOn: v.nullable(v.string()),
  backdrop: v.string(),
  backdropColor: v.string(),
  /** "S03E05" */
  code: v.string(),
  /** "7 of 10 out · all out Dec 18" for an airing weekly season; null otherwise */
  dripFact: v.nullable(v.string()),
  episode: v.number(),
  episodeTitle: v.string(),
  /** The card's facts line, in order */
  facts: v.array(AppUpNextFactSchema),
  hasMoreAiredSeasons: v.boolean(),
  isLatest: v.boolean(),
  /** Epoch ms of the most recent watched episode; null if none */
  lastWatchedAt: v.nullable(v.number()),
  /** "S02E01" of the most recent watched episode; null if none */
  lastWatchedCode: v.nullable(v.string()),
  /**
   * The card's pill, worded by the web's `lastWatchedLabel`: "S02E03 · BBC
   * iPlayer, last night" for a synced watch, "Last watched S02E03 yesterday"
   * otherwise; null if none
   */
  lastWatchedLabel: v.nullable(v.string()),
  logo: v.string(),
  logoRatio: v.nullable(v.number()),
  /** `YYYY-MM-DD` of next airing episode if known, '' otherwise */
  nextAirDate: v.string(),
  nextSeasonTba: v.boolean(),
  nextToAir: v.nullable(AppContinueNextToAirSchema),
  poster: v.string(),
  /**
   * An In progress row's synced watch of the last week: when it came in.
   * The app words the line on its own clock, "{recentSyncService},
   * {syncedWhen(at)}" ("BBC iPlayer, last night") by
   * `contract/rules/relative-date/syncedWhen`; null with `recentSyncService`
   */
  recentSyncAt: v.nullable(v.number()),
  /**
   * The service of that synced watch ("Prime Video"), and the line's short
   * form, for a row too narrow for the whole line; null when the row has no
   * synced watch of the last week
   */
  recentSyncService: v.nullable(v.string()),
  runtime: v.number(),
  season: v.number(),
  /** Done in the season (watched or skipped) */
  seasonDone: v.number(),
  seasonFinale: v.boolean(),
  seriesId: v.number(),
  slug: v.string(),
  still: v.string(),
  timeLeftMinutes: v.nullable(v.number()),
  title: v.string(),
  totalCount: v.number(),
  /** Episodes left to watch in the current season */
  toWatch: v.number(),
  watchedCount: v.number(),
});

export const AppThisWeekItemSchema = v.strictObject({
  airDate: v.string(),
  backdrop: v.string(),
  /** Episode code badge ("S03E05") on episodes/finales; null on premieres */
  code: v.nullable(v.string()),
  color: v.string(),
  episode: v.number(),
  facts: v.array(v.string()),
  isFinale: v.boolean(),
  kind: v.picklist(['episode', 'finale', 'premiere']),
  label: v.string(),
  logo: v.string(),
  logoRatio: v.nullable(v.number()),
  meta: v.array(AppFactSchema),
  note: v.nullable(v.string()),
  onWatchlist: v.boolean(),
  poster: v.string(),
  provider: v.nullable(AppProfileProviderIconSchema),
  season: v.number(),
  seriesId: v.number(),
  title: v.string(),
  waiting: v.boolean(),
});
