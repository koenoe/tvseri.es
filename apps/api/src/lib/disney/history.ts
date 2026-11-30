import * as v from 'valibot';

import { readFailure } from '@/lib/connections/http';
import type { ReadFailure } from '@/lib/connections/reader';

import { type DisneySession, exploreGet, explorePost } from './client';
import type { DatedState } from './plays';
import { type DisneyTitle, keyOf } from './titles';

/**
 * What one run reads: the dated state of every title in the catalogue, and
 * the partner Continue Watching feed for partial plays the catalogue missed.
 */

/** `userState` takes up to 1,000 pids a call (measured) */
const STATES_PER_CALL = 1000;

/**
 * v1.3 is the last version that still dates a state (`timestamp`, when the
 * last play ended) and says where it stopped (`playhead`); v1.21, which the
 * app calls, leaves both out
 */
const STATES_PATH = 'v1.3/userState';

const StatesSchema = v.object({
  data: v.object({ entityStates: v.record(v.string(), v.unknown()) }),
});

const StateSchema = v.object({
  playhead: v.optional(v.pipe(v.number(), v.minValue(0)), 0),
  progress: v.object({
    progressPercentage: v.pipe(v.number(), v.minValue(0), v.maxValue(100)),
    secondsRemaining: v.optional(v.pipe(v.number(), v.minValue(0))),
  }),
  /** ISO, with or without milliseconds; absent for a title never played */
  timestamp: v.optional(v.string()),
});

export type States = Readonly<{
  /** By pid: only titles played */
  dated: ReadonlyMap<string, DatedState>;
  /** States outside the known shape: left out, counted */
  invalid: number;
  ok: true;
}>;

/** Every pid's state, 1,000 a call; `outOfTime` when the step ends first */
export const readStates = async (
  session: DisneySession,
  pids: ReadonlyArray<string>,
  pace: () => Promise<void>,
  hasTime: () => boolean,
): Promise<States | Readonly<{ ok: true; outOfTime: true }> | ReadFailure> => {
  const dated = new Map<string, DatedState>();
  let answered = 0;
  let invalid = 0;
  for (let at = 0; at < pids.length; at += STATES_PER_CALL) {
    if (!hasTime()) {
      return { ok: true, outOfTime: true };
    }
    await pace();
    const read = await explorePost(session, STATES_PATH, {
      pids: pids.slice(at, at + STATES_PER_CALL),
    });
    if (!read.ok) {
      return read;
    }
    const parsed =
      'body' in read ? v.safeParse(StatesSchema, read.body) : undefined;
    if (!parsed?.success) {
      return readFailure('changed');
    }
    for (const [pid, raw] of Object.entries(parsed.output.data.entityStates)) {
      answered += 1;
      const state = v.safeParse(StateSchema, raw);
      if (!state.success) {
        invalid += 1;
        continue;
      }
      const { playhead, progress, timestamp } = state.output;
      if (timestamp === undefined) {
        continue;
      }
      const watchedAt = Date.parse(timestamp);
      if (Number.isNaN(watchedAt)) {
        invalid += 1;
        continue;
      }
      dated.set(pid, {
        percent: progress.progressPercentage,
        playhead,
        secondsRemaining: progress.secondsRemaining ?? null,
        watchedAt,
      });
    }
  }
  // A state for every title asked, played or not: none at all is the ids no
  // longer read (another profile's, a changed API), never "nothing watched"
  if (pids.length > 0 && answered === 0) {
    return readFailure('changed');
  }
  return { dated, invalid, ok: true };
};

/**
 * The feed's ids, asked on their own: whether they're pids was never
 * measured (the research paired them with states by row), so a refusal
 * means they aren't, and the feed's own dates stand. Only a signed-out
 * session or an outage fails the run.
 */
export const readFeedStates = async (
  session: DisneySession,
  ids: ReadonlyArray<string>,
  pace: () => Promise<void>,
  hasTime: () => boolean,
): Promise<States | Readonly<{ ok: true; outOfTime: true }> | ReadFailure> => {
  const read = await readStates(session, ids, pace, hasTime);
  return read.ok ||
    read.reason === 'signed-out' ||
    read.reason === 'unavailable'
    ? read
    : { dated: new Map(), invalid: 0, ok: true };
};

/** The pages send numbers as "3" or 3 */
const NumberSchema = v.union([
  v.number(),
  v.pipe(v.string(), v.regex(/^\d+$/), v.transform(Number)),
]);

const CwItemSchema = v.object({
  browse: v.optional(v.object({ pageId: v.optional(v.string()) })),
  durationMs: v.optional(NumberSchema),
  episodicMetadata: v.optional(
    v.object({
      episodeNumber: v.optional(NumberSchema),
      episodeTitle: v.optional(v.string()),
      seasonNumber: v.optional(NumberSchema),
    }),
  ),
  id: v.pipe(v.string(), v.minLength(1)),
  title: v.pipe(v.string(), v.minLength(1)),
  type: v.string(),
  watchHistory: v.object({
    lastEngagementEpochMs: v.number(),
    progressPercentage: v.number(),
  }),
});

const CwSchema = v.object({
  data: v.object({
    continueWatching: v.object({ items: v.array(v.unknown()) }),
  }),
});

type CwItem = Readonly<{
  /** Its own id, asked of `userState` beside the catalogue's pids */
  pid: string;
  /** Where it stopped and when: real only for a partial play */
  state: DatedState | null;
  title: DisneyTitle;
}>;

/**
 * The partner feed (TV home screens): partial plays with a real date. A 0%
 * "Watch Next" pointer is dated with the request's time, so it's no play.
 */
export const readContinueWatching = async (
  session: DisneySession,
): Promise<
  | Readonly<{ invalid: number; items: ReadonlyArray<CwItem>; ok: true }>
  | ReadFailure
> => {
  const read = await exploreGet(session, 'v1.21/partner/continueWatching');
  if (!read.ok) {
    return read;
  }
  const parsed = 'body' in read ? v.safeParse(CwSchema, read.body) : undefined;
  if (!parsed?.success) {
    return readFailure('changed');
  }
  let invalid = 0;
  const items = parsed.output.data.continueWatching.items.flatMap(
    (raw): CwItem[] => {
      const item = v.safeParse(CwItemSchema, raw);
      if (!item.success) {
        invalid += 1;
        return [];
      }
      const { browse, durationMs, episodicMetadata, id, title, type } =
        item.output;
      const { lastEngagementEpochMs, progressPercentage } =
        item.output.watchHistory;
      const runtime =
        durationMs && durationMs > 0
          ? Math.round(durationMs / 1000)
          : undefined;
      const seriesId = browse?.pageId?.replace(/^entity-/, '');
      const episode = type === 'episode' && episodicMetadata;
      const disneyTitle: DisneyTitle = episode
        ? {
            episode: episode.episodeNumber,
            key: keyOf(id, id),
            pid: id,
            ...(runtime && { runtime }),
            season: episode.seasonNumber,
            // The feed names the series as the title, its episode apart
            series: title.trim(),
            ...(seriesId && { seriesId }),
            title: episode.episodeTitle?.trim() ?? '',
          }
        : {
            key: keyOf(id, id),
            pid: id,
            ...(runtime && { runtime }),
            title: title.trim(),
          };
      const partial = progressPercentage > 0 && progressPercentage < 100;
      return [
        {
          pid: id,
          state: partial
            ? {
                percent: progressPercentage,
                playhead: Math.round(
                  ((runtime ?? 0) * progressPercentage) / 100,
                ),
                secondsRemaining: null,
                watchedAt: lastEngagementEpochMs,
              }
            : null,
          title: disneyTitle,
        },
      ];
    },
  );
  return { invalid, items, ok: true };
};
