import 'server-only';

import { PLEX_WATCH_PROVIDER } from '@tvseri.es/constants';
import type {
  BulkLibraryInputSchema,
  BulkLibraryResult,
  EpisodeRef,
  MarkEpisodesInputSchema,
  MarkScopeInputSchema,
  MarkWhen,
  SeriesPrefs,
  SetInListInputSchema,
  StopAtInputSchema,
  TvSeries,
  UnmarkEpisodesInputSchema,
  UnmarkScopeInputSchema,
  UpdateSeriesPrefs,
  User,
  WatchProvider,
} from '@tvseri.es/schemas';
import { createLimiter } from '@tvseri.es/utils';
import type * as v from 'valibot';

import type { ViewerContext } from '@/auth/viewerContext';
import { apiFailure } from '@/lib/actions/apiFailure';
import { type NoProfile, noProfile } from '@/lib/actions/noProfile';
import { type ActionResult, actionError, okResult } from '@/lib/actions/result';
import { ApiError } from '@/lib/api/client';
import { loadSeasonForWrite, loadSeriesForWrite } from '@/lib/series/forWrite';
import { loadWatchProviders } from '@/lib/series/loaders';
import { revalidateViewerStats } from '@/lib/stats/revalidateViewerStats';
import { yourService } from '@/lib/watchProviders/yourService';

import {
  hasEpisodeAired,
  lastAiredIn,
  nextEpisode,
  stopPlan,
} from '../progress';
import { toSeasonInfo } from '../seasonInfo';
import { seedToBase } from '../state';
import type { SeriesSeed } from '../types';
import {
  addToList,
  deleteScope,
  PartialWriteError,
  type ProgressItem,
  patchPrefs,
  postBatch,
  postBatchDelete,
  postScope,
  removeFromList,
  settleAll,
} from './api';
import { toBatchItems, toDeleteItems } from './batch';
import { readSeriesSeed } from './seed';

/**
 * The marking write core: watched, no date, skipped, lists and per-show
 * prefs for one viewer, whatever carries their session. A command is an
 * action's input, already checked; the viewer is a `ViewerContext`. The
 * server actions (`../actions.ts`) are its cookie adapters, and a native
 * app's route handler can be a Bearer one: the rules (aired episodes only,
 * the watch provider, the 413 fallback, the Stats refresh) stay here, once.
 */

type Input<S extends v.GenericSchema> = v.InferOutput<S>;

type WriteCommand =
  | (Readonly<{ kind: 'mark-episodes' }> &
      Input<typeof MarkEpisodesInputSchema>)
  | (Readonly<{ kind: 'unmark-episodes' }> &
      Input<typeof UnmarkEpisodesInputSchema>)
  | (Readonly<{ kind: 'mark-scope' }> & Input<typeof MarkScopeInputSchema>)
  | (Readonly<{ kind: 'unmark-scope' }> & Input<typeof UnmarkScopeInputSchema>)
  /** Marks Next up, Just now, for a show the caller hasn't seeded */
  | Readonly<{ kind: 'mark-next'; seriesId: number }>
  | Readonly<{ kind: 'prefs'; seriesId: number; patch: UpdateSeriesPrefs }>
  | (Readonly<{ kind: 'set-in-list' }> & Input<typeof SetInListInputSchema>)
  | (Readonly<{ kind: 'stop-at' }> & Input<typeof StopAtInputSchema>)
  | (Readonly<{ kind: 'bulk-library' }> & Input<typeof BulkLibraryInputSchema>);

export type WriteKind = WriteCommand['kind'];

export type CommandOf<K extends WriteKind> = Extract<
  WriteCommand,
  Readonly<{ kind: K }>
>;

export type MarkData = Readonly<{ watched: ReadonlyArray<ProgressItem> }>;

/** A stop-at's answer: what it marked and unmarked, and the prefs it stopped */
export type StopAtData = MarkData &
  Readonly<{ prefs: SeriesPrefs; unmarked: ReadonlyArray<EpisodeRef> }>;

export type MarkNextData = MarkData &
  Readonly<{ episode: EpisodeRef | null; seed: SeriesSeed }>;

/** What each command answers when it saved */
export type WriteData = Readonly<{
  'bulk-library': BulkLibraryResult;
  'mark-episodes': MarkData;
  'mark-next': MarkNextData;
  'mark-scope': MarkData;
  prefs: SeriesPrefs;
  'set-in-list': undefined;
  'stop-at': StopAtData;
  'unmark-episodes': undefined;
  'unmark-scope': undefined;
}>;

type WriteResult<T> = ActionResult<T> | NoProfile;

type ProviderUser = Readonly<{
  country?: string;
  watchProviders?: ReadonlyArray<WatchProvider>;
}>;

export type WriteOptions = Readonly<{
  /** The viewer's region for a show's services: their saved country, else the request's */
  region: (user: ProviderUser) => Promise<string>;
  /** When a "Just now" mark is dated; when absent, the time it is built */
  now?: number;
  /** The show's read, started before the viewer was known */
  series?: Promise<TvSeries | null>;
}>;

/** Bulk writes in flight at once */
const BULK_CONCURRENCY = 6;

/** An API failure, with what a multi-request write saved before it failed */
function failed(error: unknown): ActionResult<never> {
  if (error instanceof PartialWriteError) {
    const reason = failed(error.reason);
    if (reason.ok) {
      return reason;
    }
    const saved = error.watched.length > 0 || error.unmarked.length > 0;
    return saved
      ? actionError(reason.error, {
          unmarked: error.unmarked,
          watched: error.watched,
        })
      : reason;
  }
  return apiFailure('marking', error);
}

/**
 * The viewer's own Stats pages render fresh on their next visit after their
 * watched history (or favourites) changed.
 */
function historyChanged(viewerId: string) {
  revalidateViewerStats(viewerId);
}

/** `failed`, plus the Stats refresh when part of the write was saved. */
function failedAfterWrite(viewerId: string, error: unknown) {
  const result = failed(error);
  if ('partial' in result && result.partial) {
    historyChanged(viewerId);
  }
  return result;
}

/** The show's services in the viewer's region (none when that read fails) */
async function showProviders(
  series: Pick<TvSeries, 'id'>,
  user: ProviderUser,
  options: WriteOptions,
): Promise<ReadonlyArray<WatchProvider>> {
  try {
    const region = await options.region(user);
    return await loadWatchProviders(series.id, region);
  } catch {
    return [];
  }
}

async function watchProviderFor(
  series: Pick<TvSeries, 'id'>,
  user: ProviderUser,
  options: WriteOptions,
) {
  return yourService(
    await showProviders(series, user, options),
    user.watchProviders,
  );
}

/**
 * The show and the profile a mark needs: the show's read starts first (a
 * public cached read, so starting it for a caller whose profile turns out
 * unreadable discloses nothing); its failure is reported where it is awaited
 */
async function forMark(
  ctx: ViewerContext,
  seriesId: number,
  options: WriteOptions,
): Promise<Readonly<{ series: Promise<TvSeries | null>; user: User }> | null> {
  const series = options.series ?? loadSeriesForWrite(seriesId);
  series.catch(() => undefined);
  const user = await ctx.user();
  return user ? { series, user } : null;
}

const scopeWhen = (when: Exclude<MarkWhen, { kind: 'release' }>) =>
  when.kind === 'date'
    ? { watchedAt: when.watchedAt }
    : when.kind === 'unknown'
      ? { dateUnknown: true as const }
      : {};

/** Mark (or re-date) episodes, each with its own date. */
async function markEpisodes(
  ctx: ViewerContext,
  { episodes, seriesId }: CommandOf<'mark-episodes'>,
  options: WriteOptions,
): Promise<WriteResult<MarkData>> {
  const read = await forMark(ctx, seriesId, options);
  if (!read) {
    return noProfile;
  }
  try {
    const series = await read.series;
    if (!series) {
      return actionError('not-found');
    }
    const seasonNumbers = [...new Set(episodes.map((e) => e.seasonNumber))];
    const [seasons, providers] = await Promise.all([
      Promise.all(seasonNumbers.map((n) => loadSeasonForWrite(seriesId, n))),
      showProviders(series, read.user, options),
    ]);
    const userProviders = read.user.watchProviders ?? [];
    const lookup = (ref: EpisodeRef) =>
      seasons
        .find((season) => season?.seasonNumber === ref.seasonNumber)
        ?.episodes.find(
          (episode) => episode.episodeNumber === ref.episodeNumber,
        );
    const seasonInfo = { seasons: toSeasonInfo(series) };
    const now = options.now ?? Date.now();
    const items = toBatchItems({
      episodes,
      // The live date (the cached flags lag on release day)
      hasAired: (episode) =>
        hasEpisodeAired(
          episode,
          lastAiredIn(seasonInfo, episode.seasonNumber),
          now,
        ),
      knownProviders: [PLEX_WATCH_PROVIDER, ...userProviders, ...providers],
      lookup,
      now,
      series,
      userId: ctx.id,
      watchProvider: yourService(providers, userProviders),
    });
    if (items.length === 0) {
      return actionError('not-found');
    }
    const watched = await postBatch(
      { accessToken: ctx.accessToken, userId: ctx.id },
      items,
      {
        restore: episodes.every((episode) => episode.when.kind === 'restore'),
      },
    );
    historyChanged(ctx.id);
    // What was left out fails like a partial write: the client keeps what
    // was saved and rolls the rest back.
    return items.length < episodes.length
      ? actionError('not-found', { watched })
      : okResult({ watched });
  } catch (error) {
    return failedAfterWrite(ctx.id, error);
  }
}

async function unmarkEpisodes(
  ctx: ViewerContext,
  { episodes, seriesId }: CommandOf<'unmark-episodes'>,
  options: WriteOptions,
): Promise<WriteResult<undefined>> {
  try {
    const series = await (options.series ?? loadSeriesForWrite(seriesId));
    if (!series) {
      return actionError('not-found');
    }
    await postBatchDelete(
      { accessToken: ctx.accessToken, userId: ctx.id },
      toDeleteItems({ episodes, series, userId: ctx.id }),
    );
    historyChanged(ctx.id);
    return okResult(undefined);
  } catch (error) {
    return failedAfterWrite(ctx.id, error);
  }
}

/**
 * Marks every aired episode of a season (`seasonNumber`), or of the show,
 * that is neither watched nor skipped (the API leaves skips skipped). A show
 * over the API's cap (`MAX_EPISODES_PER_SERIES_MARK`, a 413) is marked
 * season by season.
 */
async function markScope(
  ctx: ViewerContext,
  scope: CommandOf<'mark-scope'>,
  options: WriteOptions,
): Promise<WriteResult<MarkData>> {
  const { seasonNumber, seriesId } = scope;
  const read = await forMark(ctx, seriesId, options);
  if (!read) {
    return noProfile;
  }
  try {
    const authContext = { accessToken: ctx.accessToken, userId: ctx.id };
    const series = await read.series;
    if (!series) {
      return actionError('not-found');
    }
    const watchProvider = await watchProviderFor(series, read.user, options);
    const when = scopeWhen(scope.when);
    const mark = (n?: number) =>
      postScope(authContext, {
        seasonNumber: n,
        seriesId,
        watchProvider,
        when,
      });
    try {
      const marked = await mark(seasonNumber);
      historyChanged(ctx.id);
      return okResult({ watched: marked });
    } catch (error) {
      if (
        !(error instanceof ApiError && error.status === 413) ||
        seasonNumber !== undefined
      ) {
        throw error;
      }
    }
    // Season by season, a few at a time; what succeeded stays saved.
    const seasons = (series.seasons ?? []).filter(
      (season) =>
        season.seasonNumber > 0 && (season.numberOfAiredEpisodes ?? 0) > 0,
    );
    const { done, failure } = await settleAll(seasons, (season) =>
      mark(season.seasonNumber),
    );
    const watched = done.flatMap(([, items]) => items);
    if (failure !== undefined) {
      throw new PartialWriteError(failure, { watched });
    }
    historyChanged(ctx.id);
    return okResult({ watched });
  } catch (error) {
    return failedAfterWrite(ctx.id, error);
  }
}

/** Unmarks a season, or the whole show. */
async function unmarkScope(
  ctx: ViewerContext,
  { seasonNumber, seriesId }: CommandOf<'unmark-scope'>,
): Promise<WriteResult<undefined>> {
  try {
    await deleteScope(
      { accessToken: ctx.accessToken, userId: ctx.id },
      { seasonNumber, seriesId },
    );
    historyChanged(ctx.id);
    return okResult(undefined);
  } catch (error) {
    return failedAfterWrite(ctx.id, error);
  }
}

/**
 * Marks Next up (Just now) for a show the caller hasn't seeded (the Remote
 * on a tile): reads progress and prefs, applies the same rule as the store
 * (`nextEpisode`). `episode: null` when everything aired is watched or
 * skipped. `seed` is the show after the write, so the store follows the
 * mark even when the Remote's own seed was still on its way (it is older,
 * so ignored).
 */
async function markNext(
  ctx: ViewerContext,
  { seriesId }: CommandOf<'mark-next'>,
  options: WriteOptions,
): Promise<WriteResult<MarkNextData>> {
  try {
    const series = options.series ?? loadSeriesForWrite(seriesId);
    const before = await readSeriesSeed(ctx, seriesId, series);
    if (!before) {
      return actionError('not-found');
    }
    const episode = nextEpisode(seedToBase(before));
    if (!episode) {
      return okResult({ episode: null, seed: before, watched: [] });
    }
    const result = await markEpisodes(
      ctx,
      {
        episodes: [{ ...episode, when: { kind: 'now' } }],
        kind: 'mark-episodes',
        seriesId,
      },
      { ...options, series },
    );
    if (!result.ok) {
      return result;
    }
    const seed: SeriesSeed = {
      ...before,
      fetchedAt: Date.now(),
      watched: [...(before.watched ?? []), ...result.data.watched],
    };
    return okResult({ ...result.data, episode, seed });
  } catch (error) {
    return failed(error);
  }
}

/**
 * A partial watch told as history (`stopPlan`), as one write the server
 * sequences: the marks (undated) first, then the later episodes off, and
 * only then the stop, so no mark can end it. The API places the stop
 * (`placeStop`) from the marks just made. What was saved before a failure
 * is answered as a partial write.
 */
async function stopAt(
  ctx: ViewerContext,
  { seriesId, upTo }: CommandOf<'stop-at'>,
  options: WriteOptions,
): Promise<WriteResult<StopAtData>> {
  const series = options.series ?? loadSeriesForWrite(seriesId);
  let watched: ReadonlyArray<ProgressItem> = [];
  let unmarked: ReadonlyArray<EpisodeRef> = [];
  try {
    const before = await readSeriesSeed(ctx, seriesId, series);
    if (!before) {
      return actionError('not-found');
    }
    const plan = stopPlan(seedToBase(before), upTo);
    if (plan.mark.length > 0) {
      const marked = await markEpisodes(
        ctx,
        {
          episodes: plan.mark.map((ref) => ({
            ...ref,
            when: { kind: 'unknown' },
          })),
          kind: 'mark-episodes',
          seriesId,
        },
        { ...options, series },
      );
      if (!marked.ok) {
        return marked;
      }
      watched = marked.data.watched;
    }
    if (plan.unmark.length > 0) {
      const removed = await unmarkEpisodes(
        ctx,
        { episodes: [...plan.unmark], kind: 'unmark-episodes', seriesId },
        { ...options, series },
      );
      if (!removed.ok) {
        return actionError(removed.error, { watched });
      }
      unmarked = plan.unmark;
    }
    const prefs = await patchPrefs(ctx.accessToken, seriesId, {
      paused: 'stop',
    });
    return okResult({ prefs, unmarked, watched });
  } catch (error) {
    return failed(new PartialWriteError(error, { unmarked, watched }));
  }
}

/**
 * Per-show prefs: skip / unskip episodes, the first-tracking answer and
 * "Never for this show" (`PATCH /me/series/:id/prefs`).
 */
async function updatePrefs(
  ctx: ViewerContext,
  { patch, seriesId }: CommandOf<'prefs'>,
): Promise<WriteResult<SeriesPrefs>> {
  try {
    const prefs = await patchPrefs(ctx.accessToken, seriesId, patch);
    // a skip can finish a show, and Stats counts the finished ones
    if (patch.skip || patch.unskip) {
      historyChanged(ctx.id);
    }
    return okResult(prefs);
  } catch (error) {
    return failed(error);
  }
}

/**
 * Adds a show to, or removes it from, Favourites or the watchlist: by id, the
 * API names the item from TMDB (a 404 for an id it doesn't know).
 */
async function setInList(
  ctx: ViewerContext,
  { list, seriesId, value }: CommandOf<'set-in-list'>,
): Promise<WriteResult<undefined>> {
  try {
    const authContext = { accessToken: ctx.accessToken, userId: ctx.id };
    if (!value) {
      await removeFromList(authContext, list, seriesId);
      if (list === 'favorites') {
        historyChanged(ctx.id);
      }
      return okResult(undefined);
    }
    await addToList(authContext, list, seriesId);
    if (list === 'favorites') {
      historyChanged(ctx.id);
    }
    return okResult(undefined);
  } catch (error) {
    return failed(error);
  }
}

/**
 * The prefs ops: a stop; its Undo (no answer, so Paused asks again, as
 * before it); Watching again (Keep: Paused asks only after new watching)
 */
const PAUSED_OF = {
  resume: 'keep',
  stop: 'stop',
  unstop: null,
} as const;

/**
 * The Library's bulk actions: the fan-out is here, 6 requests at a time
 * over the existing list and prefs routes. Lists and prefs only: nothing
 * here can touch a watched episode. Answers which shows were done and which
 * failed.
 */
async function bulkLibrary(
  ctx: ViewerContext,
  { items, op }: CommandOf<'bulk-library'>,
): Promise<WriteResult<BulkLibraryResult>> {
  try {
    const auth = { accessToken: ctx.accessToken, userId: ctx.id };
    const limit = createLimiter(BULK_CONCURRENCY);
    const one = async ({ addedAt, id }: (typeof items)[number]) => {
      switch (op) {
        case 'stop':
        case 'unstop':
        case 'resume':
          await patchPrefs(auth.accessToken, id, { paused: PAUSED_OF[op] });
          return;
        case 'watchlist-remove':
          await removeFromList(auth, 'watchlist', id);
          return;
        case 'favourites-remove':
          await removeFromList(auth, 'favorites', id);
          return;
        case 'favourites-add':
        case 'watchlist-add': {
          const list = op === 'favourites-add' ? 'favorites' : 'watchlist';
          await addToList(auth, list, id, addedAt);
          return;
        }
      }
    };
    const settled = await Promise.allSettled(
      items.map((item) => limit(() => one(item))),
    );
    const done: number[] = [];
    const failedIds: number[] = [];
    settled.forEach((result, index) => {
      const id = items[index]?.id;
      if (id !== undefined) {
        (result.status === 'fulfilled' ? done : failedIds).push(id);
      }
    });
    if (settled.some((result) => result.status === 'rejected')) {
      const reason = settled.find(
        (result): result is PromiseRejectedResult =>
          result.status === 'rejected',
      )?.reason;
      if (
        reason instanceof ApiError &&
        reason.status === 401 &&
        done.length === 0
      ) {
        return actionError('unauthenticated');
      }
    }
    if (done.length > 0 && op.startsWith('favourites')) {
      historyChanged(ctx.id);
    }
    return okResult({ done, failed: failedIds });
  } catch (error) {
    return failed(error);
  }
}

type Handlers = {
  readonly [K in WriteKind]: (
    ctx: ViewerContext,
    command: CommandOf<K>,
    options: WriteOptions,
  ) => Promise<WriteResult<WriteData[K]>>;
};

const HANDLERS: Handlers = {
  'bulk-library': bulkLibrary,
  'mark-episodes': markEpisodes,
  'mark-next': markNext,
  'mark-scope': markScope,
  prefs: updatePrefs,
  'set-in-list': setInList,
  'stop-at': stopAt,
  'unmark-episodes': unmarkEpisodes,
  'unmark-scope': unmarkScope,
};

/**
 * Runs one marking write for `ctx`. Every failure is an answer, never a
 * throw: an `ActionError` (with what a partial write saved), or
 * `NO_PROFILE` for the adapter to explain.
 */
export function writeMarks<K extends WriteKind>(
  ctx: ViewerContext,
  command: CommandOf<K>,
  options: WriteOptions,
): Promise<WriteResult<WriteData[K]>> {
  const handler: Handlers[K] = HANDLERS[command.kind as K];
  return handler(ctx, command, options);
}
