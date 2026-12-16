import {
  MAX_EPISODES_PER_SERIES_MARK,
  PLEX_WATCH_PROVIDER,
} from '@tvseri.es/constants';
import {
  compareEpisodes,
  MIN_WATCHED_AT,
  type SeriesPrefs,
  type WatchedItem,
} from '@tvseri.es/schemas';
import { lastWatchOf, SNOOZE_MS } from '@tvseri.es/utils';
import { providersFor } from '../settings/store.ts';
import {
  airedEpisodes,
  DISNEY_PROVIDER,
  episodesOf,
  type StubEpisode,
  type StubShow,
  TODAY,
  watchProviders,
} from './catalog.ts';
import { isRecord } from './http.ts';
import {
  episodeCode,
  episodeKey,
  seriesPrefs,
  seriesWatched,
  setSeriesPrefs,
  toWatchedItem,
  type UserState,
} from './store.ts';

const DAY_MS = 86_400_000;

export type When = Readonly<{ dateUnknown?: true; watchedAt: number }>;
type Provider = Readonly<{ logoPath: string; name: string }> | null;

export type MarkBody = Readonly<{ provider: Provider; when: When }>;

/** A 400 message, or null when `watchedAt` is fine. */
export const checkWatchedAt = (value: unknown): string | null =>
  typeof value === 'number' &&
  Number.isInteger(value) &&
  value >= MIN_WATCHED_AT &&
  value <= Date.now() + DAY_MS
    ? null
    : 'watchedAt must be an integer between 2000 and now + 1 day';

/**
 * A service by id, named as the API names it: TMDB's name and logo from the
 * services the stub lists (the API reads every region's), Plex its own
 */
const providerById = (id: number): NonNullable<Provider> => {
  const known = [
    PLEX_WATCH_PROVIDER,
    ...watchProviders('US'),
    ...providersFor('GB'),
    ...providersFor('DE'),
  ].find((provider) => provider.id === id);
  return known
    ? { logoPath: known.logoPath, name: known.name }
    : { logoPath: '', name: `Service ${id}` };
};

/** A body's service: by id (anything else is ignored, as the API drops it) */
export const toProvider = (value: unknown): Provider | undefined => {
  if (value === null) {
    return null;
  }
  return isRecord(value) && typeof value.id === 'number'
    ? providerById(value.id)
    : undefined;
};

/** The body of the mark routes (`CreateWatchedItemSchema`), or a 400 message. */
export const parseMarkBody = (body: unknown): MarkBody | string => {
  if (!isRecord(body)) {
    return 'Expected a JSON object';
  }
  const { dateUnknown, region, watchedAt } = body;
  if (dateUnknown !== undefined && dateUnknown !== true) {
    return 'dateUnknown can only be true';
  }
  if (dateUnknown && watchedAt !== undefined) {
    return 'Use watchedAt or dateUnknown, not both';
  }
  if (watchedAt !== undefined) {
    const problem = checkWatchedAt(watchedAt);
    if (problem) {
      return problem;
    }
  }
  const provider = toProvider(body.watchProvider);
  const hasRegion = typeof region === 'string' && /^[A-Z]{2}$/.test(region);
  if (provider === undefined && !hasRegion) {
    return 'Expected watchProvider (an object or null) or a region';
  }
  const now = Date.now();
  return {
    // A region alone resolves to the show's provider there: Disney+ in the stub
    provider:
      provider === undefined
        ? { logoPath: DISNEY_PROVIDER.logoPath, name: DISNEY_PROVIDER.name }
        : provider,
    when: dateUnknown
      ? { dateUnknown: true, watchedAt: now }
      : { watchedAt: typeof watchedAt === 'number' ? watchedAt : now },
  };
};

/** Marks leave the skipped set: "a tap on a skipped episode marks it". */
export const clearSkipped = (
  state: UserState,
  seriesId: number,
  items: ReadonlyArray<Pick<WatchedItem, 'episodeNumber' | 'seasonNumber'>>,
): void => {
  const prefs = seriesPrefs(state, seriesId);
  const marked = new Set(
    items.map((item) => episodeCode(item.seasonNumber, item.episodeNumber)),
  );
  const skipped = prefs.skipped.filter((code) => !marked.has(code));
  if (skipped.length !== prefs.skipped.length) {
    setSeriesPrefs(state, seriesId, { ...prefs, skipped });
  }
};

/**
 * New watching, as the API's `afterWatching`: a regular episode marked by
 * the viewer ends a stop or a snooze as Keep, its place kept. Undo putting
 * marks back (`?restore=true`) is no new watching.
 */
export const endPause = (
  state: UserState,
  seriesId: number,
  items: ReadonlyArray<Pick<WatchedItem, 'seasonNumber'>>,
): void => {
  const prefs = seriesPrefs(state, seriesId);
  if (
    (prefs.paused === 'stop' || prefs.paused === 'snooze') &&
    items.some((item) => item.seasonNumber > 0)
  ) {
    setSeriesPrefs(state, seriesId, {
      ...prefs,
      paused: 'keep',
      pausedAt: Date.now(),
      snoozedUntil: null,
    });
  }
};

export const watchedList = (
  state: UserState,
  seriesId: number,
  season?: number,
): WatchedItem[] =>
  [...seriesWatched(state, seriesId).values()]
    .filter((item) => season === undefined || item.seasonNumber === season)
    .sort(compareEpisodes);

const markEpisodes = (
  state: UserState,
  userId: string,
  show: StubShow,
  episodes: ReadonlyArray<StubEpisode>,
  { provider, when }: MarkBody,
  { overwrite }: Readonly<{ overwrite: boolean }>,
): void => {
  const store = seriesWatched(state, show.id);
  for (const episode of episodes) {
    const key = episodeKey(episode.season, episode.number);
    if (!overwrite && store.has(key)) {
      continue;
    }
    store.set(key, toWatchedItem(show, episode, userId, when, provider));
  }
  const marked = episodes.map((episode) => ({
    episodeNumber: episode.number,
    seasonNumber: episode.season,
  }));
  clearSkipped(state, show.id, marked);
  endPause(state, show.id, marked);
};

/** The episodes a scope mark writes: skipped ones stay skipped, as the API's */
const notSkipped = (
  state: UserState,
  seriesId: number,
  episodes: ReadonlyArray<StubEpisode>,
): ReadonlyArray<StubEpisode> => {
  const skipped = new Set(seriesPrefs(state, seriesId).skipped);
  return episodes.filter(
    (episode) => !skipped.has(episodeCode(episode.season, episode.number)),
  );
};

/** A season: its aired episodes that are neither watched nor skipped. */
export const markSeason = (
  state: UserState,
  userId: string,
  show: StubShow,
  season: number,
  body: MarkBody,
): WatchedItem[] => {
  const aired = episodesOf(show, season).filter(
    (episode) => episode.airDate <= TODAY,
  );
  const open = notSkipped(state, show.id, aired);
  markEpisodes(state, userId, show, open, body, { overwrite: false });
  return watchedList(state, show.id, season);
};

/** The whole show; null above the cap (the API answers 413). */
export const markShow = (
  state: UserState,
  userId: string,
  show: StubShow,
  body: MarkBody,
): WatchedItem[] | null => {
  const aired = airedEpisodes(show);
  if (aired.length > MAX_EPISODES_PER_SERIES_MARK) {
    return null;
  }
  const open = notSkipped(state, show.id, aired);
  markEpisodes(state, userId, show, open, body, { overwrite: false });
  return watchedList(state, show.id);
};

export const unmark = (
  state: UserState,
  seriesId: number,
  scope: Readonly<{ episode?: number; season?: number }>,
): void => {
  const store = seriesWatched(state, seriesId);
  for (const [key, item] of store) {
    // The whole show keeps its specials, as the API's does
    const inSeason =
      scope.season === undefined
        ? item.seasonNumber > 0
        : item.seasonNumber === scope.season;
    const inEpisode =
      scope.episode === undefined || item.episodeNumber === scope.episode;
    if (inSeason && inEpisode) {
      store.delete(key);
    }
  }
};

const CODE = /^S(\d{1,3})E(\d{1,4})$/i;

/** `s2e5` and `S002E005` both become `S02E05`; null when it isn't a code. */
const normaliseCode = (value: unknown): string | null => {
  const match = typeof value === 'string' ? CODE.exec(value) : null;
  return match ? episodeCode(Number(match[1]), Number(match[2])) : null;
};

const codes = (value: unknown): string[] | null => {
  if (!Array.isArray(value) || value.length < 1 || value.length > 2000) {
    return null;
  }
  const normalised = value.map(normaliseCode);
  return normalised.every((code) => code !== null)
    ? (normalised as string[])
    : null;
};

const ALLOWED_PREF_KEYS = new Set([
  'firstTrackingAnswered',
  'neverAskBefore',
  'paused',
  'skip',
  'unskip',
  'waitSeason',
]);

/**
 * Applies `PATCH /me/series/:id/prefs`; a string is a 400 message. A stop
 * is placed as the API places it: the last regular watch of `watched`
 * (`lastWatchOf`), its date kept for a stop at the same place.
 */
export const patchPrefs = (
  prefs: SeriesPrefs,
  body: unknown,
  now: number,
  watched: ReadonlyArray<
    Readonly<{
      seasonNumber: number;
      episodeNumber: number;
      watchedAt: number;
      dateUnknown?: boolean;
    }>
  > = [],
): SeriesPrefs | string => {
  if (!isRecord(body) || Object.keys(body).length === 0) {
    return 'Nothing to update';
  }
  if (Object.keys(body).some((key) => !ALLOWED_PREF_KEYS.has(key))) {
    return 'Unknown field';
  }
  let next = { ...prefs };
  const skip = body.skip === undefined ? [] : codes(body.skip);
  const unskip = body.unskip === undefined ? [] : codes(body.unskip);
  if (skip === null || unskip === null) {
    return 'Expected episode codes like S02E05';
  }
  if (skip.some((code) => unskip.includes(code))) {
    return 'An episode cannot be skipped and unskipped at once';
  }
  const skipped = new Set([...next.skipped, ...skip]);
  for (const code of unskip) {
    skipped.delete(code);
  }
  next = { ...next, skipped: [...skipped].sort() };
  if (body.firstTrackingAnswered !== undefined) {
    if (typeof body.firstTrackingAnswered !== 'boolean') {
      return 'firstTrackingAnswered must be a boolean';
    }
    next = {
      ...next,
      firstTrackingAnsweredAt: body.firstTrackingAnswered
        ? (next.firstTrackingAnsweredAt ?? now)
        : null,
    };
  }
  if (body.neverAskBefore !== undefined) {
    if (typeof body.neverAskBefore !== 'boolean') {
      return 'neverAskBefore must be a boolean';
    }
    next = { ...next, neverAskBefore: body.neverAskBefore };
  }
  if (body.paused !== undefined) {
    if (
      body.paused !== null &&
      body.paused !== 'keep' &&
      body.paused !== 'snooze' &&
      body.paused !== 'stop'
    ) {
      return 'paused must be keep, snooze, stop or null';
    }
    // a snooze is dated as the API dates it; any other answer ends it
    next = {
      ...next,
      paused: body.paused,
      pausedAt: body.paused === null ? null : now,
      snoozedUntil: body.paused === 'snooze' ? now + SNOOZE_MS : null,
      ...(body.paused === 'snooze' && { waitSeason: null }),
    };
    if (body.paused === 'stop') {
      const last = lastWatchOf(watched);
      const code = last
        ? episodeCode(last.seasonNumber, last.episodeNumber)
        : null;
      next = {
        ...next,
        stoppedAt:
          code === null
            ? null
            : next.stoppedAt?.code === code
              ? next.stoppedAt
              : { at: now, code },
        // a stopped show waits for nothing
        waitSeason: null,
      };
    }
  }
  if (body.waitSeason !== undefined) {
    const season = body.waitSeason;
    if (season !== null && !(Number.isInteger(season) && Number(season) > 0)) {
      return 'waitSeason must be a season number or null';
    }
    // The stub dates no binge day: the page's own season read does
    next = {
      ...next,
      waitSeason:
        season === null
          ? null
          : { at: now, season: Number(season), until: null },
    };
  }
  return next;
};
