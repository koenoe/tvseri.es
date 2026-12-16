import type { WatchingNow } from '@tvseri.es/schemas';
import { watchingNowHoldsUntil, watchingNowOf } from '@tvseri.es/utils';

import { getListIdsByRecency } from '@/lib/db/list';
import { getSeriesPrefsMany } from '@/lib/db/prefs';
import {
  readWatchingNowItems,
  type StoredWatchingNow,
  storeWatchingNow,
} from '@/lib/db/watchingNow';
import { MAX_IN_PROGRESS } from '@/lib/followed';
import { analyzeTracked } from '@/lib/overview';
import { readShowItems } from '@/lib/rollups';
import { getSeriesFacts } from '@/lib/seriesFacts';
import { withTmdbCap } from '@/lib/upstream/requestCap';
import { createLimiter } from '@/utils/limit';
import { logWarn } from '@/utils/logWarn';

/**
 * What someone is watching now, as others see it (Circle, the follow lists):
 * their Up next's first series (`watchingNowOf`), worked out once and stored
 * (`lib/db/watchingNow`), so a view of many people is one BatchGetItem and no
 * TMDB call.
 *
 * - Exact after every write: each write to its inputs (In progress, prefs,
 *   watch summaries) marks the stored answer out of date at once, and the
 *   watched stream and the nightly job work it out again.
 * - Exact over time: the answer only changes without a write at UTC midnight
 *   (air dates) or when a snooze ends, and it is stored until then
 *   (`watchingNowHoldsUntil`).
 * - What stays stale is TMDB changing a series' facts during the day (an
 *   episode added or redated, a new title): once their Up next has read the
 *   new facts, what others see trails it until the member's next write or
 *   UTC midnight, so by less than a day.
 *
 * An answer missing or out of date is worked out live, as Up next reads it,
 * and stored for the next view.
 */

/**
 * TMDB calls one follow list page or Circle may make for the facts of the
 * people's series whose answer isn't stored; stored facts are free (stale
 * ones are served). A series with no facts past the cap is left out of that
 * view, as it would be from their Up next if TMDB couldn't be read, and the
 * answer isn't stored until a later view has them all.
 */
const MAX_WATCHING_TMDB_CALLS = 20;
const WATCHING_CONCURRENCY = 10;

type Answer = Readonly<{
  watching: WatchingNow | null;
  until: number;
  /** Every series In progress had its facts: the answer may be stored */
  complete: boolean;
}>;

/**
 * Worked out as Up next is, from consistent reads of the table (the answer
 * is stored, so a lagging index must not shape it)
 */
const workOut = async (userId: string, now: number): Promise<Answer> => {
  const ids = (await getListIdsByRecency(userId, 'IN_PROGRESS')).slice(
    0,
    MAX_IN_PROGRESS,
  );
  if (ids.length === 0) {
    return {
      complete: true,
      until: watchingNowHoldsUntil([], now),
      watching: null,
    };
  }
  const [facts, prefs, watched] = await Promise.all([
    getSeriesFacts(ids),
    getSeriesPrefsMany(userId, ids, { consistent: true }),
    readShowItems(userId, ids, { consistent: true }),
  ]);
  const tracked = ids.map((id) => ({ id }));
  return {
    complete: ids.every((id) => facts.has(id)),
    until: watchingNowHoldsUntil(prefs.values(), now),
    watching: watchingNowOf(
      analyzeTracked(tracked, { facts, prefs, watched }, now),
    ),
  };
};

/**
 * Stores an answer worked out after `stored` was read, when it had every
 * series' facts (an answer short of some isn't the rule's)
 */
const keep = async (
  userId: string,
  stored: StoredWatchingNow | undefined,
  answer: Answer,
) => {
  if (answer.complete) {
    await storeWatchingNow(userId, stored?.rev ?? 0, answer);
  }
};

const freshAnswer = (stored: StoredWatchingNow | undefined, now: number) =>
  stored?.answer &&
  stored.answer.rev === stored.rev &&
  now < stored.answer.until
    ? stored.answer
    : undefined;

/**
 * Works out what the member is watching now and stores it: for the writers
 * that know they changed it (the watched stream, the nightly job) and the
 * backfill (`write: false` for its dry run). Throws on a failed read or
 * write, so a stream batch is retried.
 */
export const refreshWatchingNow = async (
  userId: string,
  now: number,
  { write = true }: Readonly<{ write?: boolean }> = {},
) => {
  const stored = (
    await readWatchingNowItems([userId], { consistent: true })
  ).get(userId);
  const answer = await withTmdbCap(MAX_WATCHING_TMDB_CALLS, () =>
    workOut(userId, now),
  );
  // Nobody watching and nothing stored: the first view stores it, and a
  // nightly message redelivered after delete account's sweep leaves no row
  if (write && (stored || answer.watching)) {
    await keep(userId, stored, answer);
  }
  return {
    complete: answer.complete,
    /** A stored answer held already */
    held: freshAnswer(stored, now) !== undefined,
    watching: answer.watching,
  };
};

/**
 * What each of many people is watching now (the follow lists, Circle): the
 * stored answers in one read, the rest worked out live and stored
 */
export const readWatchingNowMany = async (
  userIds: ReadonlyArray<string>,
  now: number,
): Promise<ReadonlyMap<string, WatchingNow | null>> => {
  const stored = await readWatchingNowItems(userIds);
  const answers = new Map<string, WatchingNow | null>();
  const missing: string[] = [];
  for (const id of userIds) {
    const fresh = freshAnswer(stored.get(id), now);
    if (fresh) {
      answers.set(id, fresh.watching);
    } else {
      missing.push(id);
    }
  }
  const limit = createLimiter(WATCHING_CONCURRENCY);
  await withTmdbCap(MAX_WATCHING_TMDB_CALLS, () =>
    Promise.all(
      missing.map((id) =>
        limit(async () => {
          const answer = await workOut(id, now);
          answers.set(id, answer.watching);
          await keep(id, stored.get(id), answer).catch((error: unknown) =>
            logWarn(`Watching now: storing ${id}'s answer failed`, error),
          );
        }),
      ),
    ),
  );
  return answers;
};
