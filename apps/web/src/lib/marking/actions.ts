'use server';

import {
  BulkLibraryInputSchema,
  type BulkLibraryResult,
  MarkEpisodesInputSchema,
  MarkScopeInputSchema,
  SeriesIdInputSchema,
  type SeriesPrefs,
  SetInListInputSchema,
  StopAtInputSchema,
  UnmarkEpisodesInputSchema,
  UnmarkScopeInputSchema,
  type UpdateSeriesPrefs,
  UpdateSeriesPrefsSchema,
} from '@tvseri.es/schemas';
import * as v from 'valibot';

import { missingUser } from '@/auth/missingUser';
import {
  cookieViewer,
  cookieViewerWithProfile,
  type ViewerContext,
} from '@/auth/viewerContext';
import { apiFailure } from '@/lib/actions/apiFailure';
import { isNoProfile } from '@/lib/actions/noProfile';
import { type ActionResult, actionError } from '@/lib/actions/result';
import { resolveRegion } from '@/lib/geo';
import { loadSeriesForWrite } from '@/lib/series/forWrite';
import {
  type CommandOf,
  type MarkData,
  type MarkNextData,
  type StopAtData,
  type WriteData,
  type WriteKind,
  type WriteOptions,
  writeMarks,
} from './server/write';

/**
 * The marking server actions: the one write path for watched, no date,
 * skipped, lists and per-show prefs, as the cookie's adapters over the
 * write core (`server/write.ts`). Each validates its input and
 * authenticates (the proxy has refreshed the session before an action runs;
 * actions only read it); the core acts on the caller's own account. Clients
 * call them through `useMarking()` (the Library's bulk edits through
 * `useBulk()`), never directly: that's where optimism, toasts and Undo live.
 */

type SignedIn = Readonly<{
  ctx: ViewerContext;
  series?: WriteOptions['series'];
}>;

/** Who, from the token alone (`getViewer`): the profile only if the write asks */
async function viewerOnly(): Promise<SignedIn | null> {
  const ctx = await cookieViewer();
  return ctx && { ctx };
}

/**
 * For a mark: the session with the profile (services, country: the watch
 * provider), and the show, whose read starts before the session (`GET /me`)
 * instead of after it: a public cached read, so starting it for a caller
 * who turns out signed out discloses nothing. Its failure is reported where
 * it is awaited.
 */
async function withProfileAndSeries(
  input: Readonly<{ seriesId: number }>,
): Promise<SignedIn | null> {
  const series = loadSeriesForWrite(input.seriesId);
  series.catch(() => undefined);
  const ctx = await cookieViewerWithProfile();
  return ctx && { ctx, series };
}

/**
 * The adapter every action is: `input` checked against `schema`
 * (`invalid`), the caller signed in through `signIn` (`unauthenticated`;
 * `failed` when their account can't be read, `missingUser`), then the
 * core's `command`.
 */
async function act<S extends v.GenericSchema, K extends WriteKind>(
  schema: S,
  input: unknown,
  signIn: (input: v.InferOutput<S>) => Promise<SignedIn | null>,
  command: (input: v.InferOutput<S>) => CommandOf<K>,
): Promise<ActionResult<WriteData[K]>> {
  const parsed = v.safeParse(schema, input);
  if (!parsed.success) {
    return actionError('invalid');
  }
  const signedIn = await signIn(parsed.output);
  if (!signedIn) {
    return actionError(await missingUser());
  }
  const result = await writeMarks(signedIn.ctx, command(parsed.output), {
    region: resolveRegion,
    series: signedIn.series,
  }).catch((error) => apiFailure('marking', error));
  return isNoProfile(result) ? actionError(await missingUser()) : result;
}

/** Mark (or re-date) episodes, each with its own date. */
export async function markEpisodes(
  input: v.InferInput<typeof MarkEpisodesInputSchema>,
): Promise<ActionResult<MarkData>> {
  return act(MarkEpisodesInputSchema, input, withProfileAndSeries, (mark) => ({
    ...mark,
    kind: 'mark-episodes',
  }));
}

export async function unmarkEpisodes(
  input: v.InferInput<typeof UnmarkEpisodesInputSchema>,
): Promise<ActionResult> {
  return act(UnmarkEpisodesInputSchema, input, viewerOnly, (unmark) => ({
    ...unmark,
    kind: 'unmark-episodes',
  }));
}

/**
 * Marks every aired episode of a season (`seasonNumber`), or of the show,
 * that is neither watched nor skipped (the API leaves skips skipped).
 */
export async function markScope(
  input: v.InferInput<typeof MarkScopeInputSchema>,
): Promise<ActionResult<MarkData>> {
  return act(MarkScopeInputSchema, input, withProfileAndSeries, (scope) => ({
    ...scope,
    kind: 'mark-scope',
  }));
}

/** Unmarks a season, or the whole show. */
export async function unmarkScope(
  input: v.InferInput<typeof UnmarkScopeInputSchema>,
): Promise<ActionResult> {
  return act(UnmarkScopeInputSchema, input, viewerOnly, (scope) => ({
    ...scope,
    kind: 'unmark-scope',
  }));
}

const PrefsInputSchema = v.tuple([
  SeriesIdInputSchema,
  UpdateSeriesPrefsSchema,
]);

/**
 * Per-show prefs: skip / unskip episodes, the first-tracking answer and
 * "Never for this show" (`PATCH /me/series/:id/prefs`).
 */
export async function updateSeriesPrefs(
  seriesIdInput: number,
  patchInput: UpdateSeriesPrefs,
): Promise<ActionResult<SeriesPrefs>> {
  return act(
    PrefsInputSchema,
    [{ seriesId: seriesIdInput }, patchInput],
    viewerOnly,
    ([{ seriesId }, patch]) => ({ kind: 'prefs', patch, seriesId }),
  );
}

/** Adds a show to, or removes it from, Favourites or the watchlist. */
export async function setInList(
  input: v.InferInput<typeof SetInListInputSchema>,
): Promise<ActionResult> {
  return act(SetInListInputSchema, input, viewerOnly, (set) => ({
    ...set,
    kind: 'set-in-list',
  }));
}

/**
 * Stopped after… (the welcome's Watched step): the marks up to `upTo`, the
 * later episodes off, then the stop, in that order in one action
 */
export async function stopAt(
  input: v.InferInput<typeof StopAtInputSchema>,
): Promise<ActionResult<StopAtData>> {
  return act(StopAtInputSchema, input, withProfileAndSeries, (stop) => ({
    ...stop,
    kind: 'stop-at',
  }));
}

/**
 * The Library's bulk actions in one server action: Next runs a tab's
 * actions one at a time, so the fan-out is in the core. Lists and prefs
 * only.
 */
export async function bulkLibrary(
  input: v.InferInput<typeof BulkLibraryInputSchema>,
): Promise<ActionResult<BulkLibraryResult>> {
  return act(BulkLibraryInputSchema, input, viewerOnly, (bulk) => ({
    ...bulk,
    kind: 'bulk-library',
  }));
}

/**
 * Marks Next up (Just now) for a show the page hasn't seeded (the Remote on
 * a tile); `episode: null` when everything aired is watched or skipped.
 */
export async function markNextEpisode(
  input: v.InferInput<typeof SeriesIdInputSchema>,
): Promise<ActionResult<MarkNextData>> {
  return act(SeriesIdInputSchema, input, viewerOnly, ({ seriesId }) => ({
    kind: 'mark-next',
    seriesId,
  }));
}
