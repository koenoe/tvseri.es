import {
  type Catalog,
  createEpisodeMatcher,
  importItemOf,
  MATCHER_VERSION,
  namesEpisode,
  seriesCandidateOf,
} from '@tvseri.es/import';
import {
  type ConnectionService,
  type ConnectionSyncError,
  type ImportBatch,
  syncTag,
} from '@tvseri.es/schemas';
import { chunk, sleep } from '@tvseri.es/utils';
import { type OpenedSecret, openSecret } from '@tvseri.es/utils/sealedSecret';
import { readShow } from '@/lib/catalogue';
import {
  type Connection,
  getConnection,
  type StoredSync,
} from '@/lib/db/connections';
import {
  keepMatchedTitles,
  notThisShowOf,
} from '@/lib/db/connections/notThisShow';
import {
  advanceStep,
  checkpointSync,
  failSync,
  finishSync,
  saveRenewedSecret,
} from '@/lib/db/connections/sync';
import {
  addUnresolved,
  closeUnresolved,
  type OpenEntry,
  openEntriesAfter,
  resolveOpenOf,
} from '@/lib/db/connections/unresolved';
import { getWatchingTitles } from '@/lib/db/list';
import { addEvent } from '@/lib/db/notifications';
import { writeWatchedBatch } from '@/lib/imports/write';
import { seasonForMark } from '@/lib/marking/catalog';
import type { NotifyEvent } from '@/lib/notify/events';
import { orLeaveOut } from '@/utils/orLeaveOut';
import { decideSweep, planOf, rememberShows } from './candidates';
import { asBrowser, readFailure } from './http';
import { humanPauseMs } from './pace';
import {
  type HistoryEntry,
  type HistorySession,
  isPastCutoff,
  type ReadFailure,
  type ReadFailureReason,
  type ServiceReader,
} from './reader';
import { READERS } from './readers';
import type { ConnectionSyncMessage } from './request';
import { searchForSync } from './search';
import { type PagePlay, suggestUnfinished } from './unfinished';

/**
 * A connection's sync, the same for every service: reads the history newest
 * first, matches with the CSV import's matcher, writes as the import does and
 * keeps doubtful entries for review; an unfinished episode with a later one
 * started after it is suggested there (./unfinished.ts), never written.
 * Checkpoints after every page. A later
 * sync stops two days before the last synced watch date. A run ends by
 * re-matching open review entries once per matcher version. A match the
 * viewer said is not that show (../db/connections/notThisShow.ts) is skipped
 * everywhere, and the titles it matched are kept per show for that.
 */

/** `stale`: the run lost its claim. `later`: the same message goes again after that many seconds */
export type SyncOutcome =
  'done' | 'failed' | 'stale' | Readonly<{ later: number }>;

/** Service refusals (429/5xx) in a row before the run fails */
const MAX_STRIKES = 3;
/**
 * Steps in a row that start a whole-history read over and run out of time
 * again: past this, each is a strike, so a service too slow for one step
 * fails the run rather than loop
 */
const MAX_STALLS = 3;
/** Unless the service sends `Retry-After` */
const RETRY_DELAY_SECONDS = 300;
/** SQS's longest delay: a longer `Retry-After` gets this, and a strike if still busy */
const MAX_DELAY_SECONDS = 900;

/**
 * Runs in a row a title's lookup may be busy, each failing the page, before
 * the reader reads past it: a title that never answers can't stall the sync
 */
const MAX_BUSY_RUNS = 3;
/** Busy titles remembered, newest first */
const MAX_BUSY_TITLES = 20;

/** Busy on as many earlier runs: this run's own retries still ask */
export const readPastOf = (sync: StoredSync): ReadonlySet<string> =>
  new Set(
    (sync.busy ?? [])
      .filter(
        ({ runId, runs }) => runs >= MAX_BUSY_RUNS && runId !== sync.runId,
      )
      .map(({ key }) => key),
  );

/** Counts each title once a run: a retry within the run is the same run */
export const withBusy = (
  sync: StoredSync,
  keys: ReadonlyArray<string>,
): StoredSync => {
  const busy = [...(sync.busy ?? [])];
  for (const key of keys) {
    const at = busy.findIndex((entry) => entry.key === key);
    const was = at === -1 ? undefined : busy.splice(at, 1)[0];
    busy.unshift(
      was?.runId === sync.runId
        ? was
        : { key, runId: sync.runId, runs: (was?.runs ?? 0) + 1 },
    );
  }
  return { ...sync, busy: busy.slice(0, MAX_BUSY_TITLES) };
};

export const withAnswered = (
  sync: StoredSync,
  keys: ReadonlyArray<string> = [],
): StoredSync =>
  sync.busy && keys.length > 0
    ? { ...sync, busy: sync.busy.filter(({ key }) => !keys.includes(key)) }
    : sync;

const isOutcome = (value: object | string): value is SyncOutcome | 'continue' =>
  typeof value === 'string' || 'later' in value;
/** The import's batch cap (`ImportBatchSchema`) */
const WRITE_BATCH = 100;

const apiCatalog: Catalog = {
  getSeason: seasonForMark,
  getTvSeries: (id) => readShow(id, 'mark'),
  searchTvSeries: searchForSync,
};

export type SyncDeps = Readonly<{
  catalog: Catalog;
  pause: () => Promise<void>;
  readerOf: (service: ConnectionService) => ServiceReader;
}>;

const defaultDeps: SyncDeps = {
  catalog: apiCatalog,
  pause: () => sleep(humanPauseMs()),
  readerOf: (service) => READERS[service],
};

type Run = Readonly<{
  /** A match the viewer said is not that show (read once per run) */
  isNotThisShow: (serviceTitle: string, seriesId: number) => boolean;
  reader: ServiceReader;
  service: ConnectionService;
  userId: string;
}>;

type MatchedTitle = Readonly<{ seriesId: number; serviceTitle: string }>;

type Match = ReturnType<typeof createEpisodeMatcher>['match'];

type PageResult = Readonly<{
  sync: StoredSync;
  /** An entry older than the cut-off: nothing further to read */
  reachedEnd: boolean;
}>;

const writeMatches = async (
  { reader, service, userId }: Run,
  sync: StoredSync,
  items: ReadonlyArray<ImportBatch[number]>,
  afterBatch?: (from: number, count: number) => Promise<unknown>,
): Promise<Pick<StoredSync, 'seriesIds' | 'skipped' | 'written'>> => {
  let { skipped, written } = sync;
  // A chain begun before series were counted keeps counting none
  const series = sync.seriesIds && new Set(sync.seriesIds);
  let from = 0;
  for (const batch of chunk(items, WRITE_BATCH)) {
    const result = await writeWatchedBatch(
      userId,
      syncTag(service, sync.chainId),
      batch,
      { countOwnWrites: true, watchProvider: reader.watchProvider },
    );
    written += result.written;
    skipped += result.skipped;
    for (const id of result.writtenSeries) {
      series?.add(id);
    }
    await afterBatch?.(from, batch.length);
    from += batch.length;
  }
  return { seriesIds: series && [...series], skipped, written };
};

/**
 * A catalogue failure throws, so the page is read again later rather than
 * an entry kept as "not found". A page read again counts once.
 * Accepted limit: pages count by position, so a history that grew between a
 * failed run and its resume can count some entries twice.
 */
const syncEntries = async (
  run: Run,
  sync: StoredSync,
  entries: ReadonlyArray<HistoryEntry>,
  match: Match,
  now: number,
): Promise<PageResult | 'stale'> => {
  let {
    films,
    latestPlay,
    newest,
    notThisShow,
    unresolved,
    unresolvedOverflow,
  } = sync;
  let reachedEnd = false;
  const toWrite: ImportBatch[number][] = [];
  const plays: PagePlay[] = [];
  const matched: MatchedTitle[] = [];

  for (const entry of entries) {
    if (isPastCutoff(entry.watchedAt, sync.stopBefore)) {
      reachedEnd = true;
      break;
    }
    if (!entry.marked) {
      newest = Math.max(newest ?? 0, entry.watchedAt);
    }
    // A hand mark too: the card reads its plays from here down
    latestPlay = Math.max(latestPlay ?? 0, entry.watchedAt);
    const { row } = entry;
    if (!row) {
      films += entry.unfinished ? 0 : 1;
      continue;
    }
    const matchedTo = await match(row);
    if (
      matchedTo.kind === 'matched' &&
      run.isNotThisShow(row.title, matchedTo.tvSeries.id)
    ) {
      // Not written, not suggested, not kept for review: counted
      notThisShow += entry.unfinished ? 0 : 1;
      continue;
    }
    // A guessed name's match is offered, never taken
    const result =
      entry.guessed && matchedTo.kind === 'matched'
        ? ({
            kind: 'problem',
            problem: {
              candidates: [seriesCandidateOf(matchedTo.tvSeries)],
              kind: 'ambiguous',
            },
          } as const)
        : matchedTo;
    if (result.kind === 'matched') {
      matched.push({ seriesId: result.tvSeries.id, serviceTitle: row.title });
      plays.push({
        episodeNumber: result.episode.episodeNumber,
        finished: !entry.unfinished,
        key: entry.key,
        row: { episode: row.episode, season: row.season, title: row.title },
        seasonNumber: result.seasonNumber,
        seriesId: result.tvSeries.id,
        watchedAt: entry.watchedAt,
      });
    }
    if (entry.unfinished) {
      // Never written, nor kept as a match problem: at most suggested below
      continue;
    }
    if (result.kind === 'matched') {
      // The batch write sets the service on every item
      toWrite.push(importItemOf(result, row.watchedAt, now));
      continue;
    }
    const added = await addUnresolved(
      run.userId,
      run.service,
      sync,
      {
        ...(entry.guessed && { guessed: true }),
        key: entry.key,
        problem: result.problem,
        row: { episode: row.episode, season: row.season, title: row.title },
        watchedAt: entry.watchedAt,
      },
      now,
    );
    if (added === 'stale') {
      return 'stale';
    }
    if (added === 'added') {
      unresolved += 1;
    } else if (added === 'full') {
      unresolvedOverflow += 1;
    }
  }

  // Not held to the claim: Disconnect keeps what was synced, so a page
  // landing just after it is as one landing just before
  const counts = await writeMatches(run, sync, toWrite);
  await keepMatchedTitles(run.userId, run.service, matched);
  // Written now: a suggestion for one of them (finished at last) is settled
  await resolveOpenOf(
    run.userId,
    run.service,
    plays.filter((play) => play.finished).map(({ key }) => key),
    now,
  );
  const suggested = await suggestUnfinished(
    run,
    { ...sync, unresolved, unresolvedOverflow },
    plays,
    match,
    now,
  );
  if (suggested === 'stale') {
    return 'stale';
  }

  return {
    reachedEnd,
    sync: {
      ...sync,
      ...counts,
      ...suggested,
      films,
      ...(latestPlay !== undefined && { latestPlay }),
      newest,
      notThisShow,
      page: sync.page + 1,
      strikes: 0,
    },
  };
};

const ERROR_OF: Readonly<
  Record<Exclude<ReadFailureReason, 'unavailable'>, ConnectionSyncError>
> = {
  changed: 'changed',
  // Not a fault: the card asks for the next Sync now, no alarm goes off
  expired: 'expired',
  // Not a fault either: the member's to renew
  'no-subscription': 'no-subscription',
  'profile-changed': 'profile-changed',
  'read-failed': 'failed',
  'signed-out': 'signed-out',
};

const stepOf = (sync: StoredSync) =>
  sync.recheckFrom === undefined ? `page ${sync.page}` : 'review';

/**
 * One line per run for Logs Insights. A changed service logs as an error so
 * it stands out: its reader needs work. Never a session, cookie or entry.
 */
const logRunEnd = (
  { reader, service, userId }: Run,
  sync: StoredSync,
  error: ConnectionSyncError | null,
  step: string,
) => {
  const line = JSON.stringify({
    durationMs: Date.now() - sync.requestedAt,
    films: sync.films,
    invalid: sync.invalid,
    msg: `[${reader.label}] run ${error ? 'failed' : 'done'}`,
    notThisShow: sync.notThisShow,
    outcome: error ? 'failed' : 'done',
    pages: sync.page,
    reason: error,
    runId: sync.runId,
    service,
    skipped: sync.skipped,
    step,
    strikes: sync.strikes,
    unresolved: sync.unresolved,
    unresolvedOverflow: sync.unresolvedOverflow,
    userId,
    written: sync.written,
  });
  if (error === 'changed') {
    console.error(line);
  } else if (error) {
    console.warn(line);
  } else {
    console.log(line);
  }
};

/** Fails the run as `error`: `failed`, or `stale` once it lost its claim */
const fail = async (
  run: Run,
  sync: StoredSync,
  error: ConnectionSyncError,
  step = stepOf(sync),
): Promise<SyncOutcome> => {
  if (!(await failSync(run.userId, run.service, sync, error))) {
    return 'stale';
  }
  logRunEnd(run, sync, error, step);
  return 'failed';
};

/** A busy service or TMDB failure: tried again later; the third in a row fails the run, keeping its checkpoint */
const strike = async (
  run: Run,
  sync: StoredSync,
  failAs: ConnectionSyncError,
  retryAfterSeconds?: number,
): Promise<SyncOutcome> => {
  const strikes = sync.strikes + 1;
  if (strikes >= MAX_STRIKES) {
    return fail(run, sync, failAs);
  }
  const later = Math.min(
    retryAfterSeconds ?? RETRY_DELAY_SECONDS,
    MAX_DELAY_SECONDS,
  );
  return (await checkpointSync(run.userId, run.service, { ...sync, strikes }))
    ? { later }
    : 'stale';
};

const onReadFailure = (
  run: Run,
  sync: StoredSync,
  { reason, retryAfterSeconds }: ReadFailure,
  step = stepOf(sync),
): Promise<SyncOutcome> =>
  reason === 'unavailable'
    ? strike(run, sync, 'rate-limited', retryAfterSeconds)
    : fail(run, sync, ERROR_OF[reason], step);

type Opened = Readonly<{ secret: OpenedSecret; session: HistorySession }>;

/** The stored secret, opened for this run: the caller closes it (`secret.close`) */
const open = async (
  run: Run,
  sync: StoredSync,
  connection: Connection,
): Promise<Opened | SyncOutcome> => {
  const { reader, service, userId } = run;
  // A manual-sync service between Sync nows: its last run let the session go
  if (connection.secret === undefined) {
    return onReadFailure(run, sync, readFailure('expired'), 'open');
  }
  let secret: OpenedSecret;
  try {
    secret = await openSecret(userId, service, connection.secret);
  } catch (error) {
    console.error(
      `[${reader.label}] could not open the session | User: ${userId}`,
      error,
    );
    return fail(run, sync, 'failed', 'open');
  }
  // Whatever throws from here, the data key goes with it
  try {
    const opened = await reader.open(
      secret.plaintext,
      connection.profileId,
      planOf(
        sync,
        connection.lastSyncedAt,
        Date.now(),
        // Only a night of candidates asks about them
        sync.full === false ? await getWatchingTitles(run.userId) : [],
      ),
    );
    if (!opened.ok) {
      const kept =
        opened.secret === undefined ||
        opened.secret === secret.plaintext ||
        (await keepSecret(run, sync, secret, opened.secret));
      secret.close();
      return kept ? onReadFailure(run, sync, opened, 'open') : 'stale';
    }
    const { session } = opened;
    if (
      session.secret !== secret.plaintext &&
      !(await keepSecret(run, sync, secret, session.secret))
    ) {
      secret.close();
      return 'stale';
    }
    return { secret, session };
  } catch (error) {
    secret.close();
    throw error;
  }
};

/**
 * A service may renew its cookies on any read (Prime Video on every one) and
 * refuse the old ones next time, so this runs after opening and each page.
 * Sealed under the run's own data key: no KMS call per page.
 */
const keepSecret = (
  { service, userId }: Run,
  sync: StoredSync,
  stored: OpenedSecret,
  secret: string,
): Promise<boolean> =>
  saveRenewedSecret(userId, service, sync.runId, stored.reseal(secret));

const errorNames = (error: unknown): string =>
  error instanceof Error
    ? [error.name, error.cause instanceof Error ? error.cause.name : null]
        .filter(Boolean)
        .join(' from ')
    : 'unknown';

const readHistory = async (
  run: Run,
  connection: Connection,
  start: StoredSync,
  match: Match,
  hasTime: () => boolean,
  deps: SyncDeps,
): Promise<StoredSync | SyncOutcome | 'continue'> => {
  const opened = await open(run, start, connection);
  if (isOutcome(opened)) {
    return opened;
  }
  try {
    return await readPages(run, opened, start, match, hasTime, deps);
  } finally {
    // The data key lives only as long as the run
    opened.secret.close();
  }
};

const readPages = async (
  run: Run,
  { secret, session }: Opened,
  start: StoredSync,
  match: Match,
  hasTime: () => boolean,
  deps: SyncDeps,
): Promise<StoredSync | SyncOutcome | 'continue'> => {
  const { reader, service, userId } = run;
  let sync = start;
  let kept = session.secret;
  while (hasTime()) {
    let read: Awaited<ReturnType<HistorySession['readPage']>> | null;
    try {
      read = await session.readPage(sync.page, {
        from: sync.cursor,
        hasTime,
        readPast: readPastOf(sync),
        stopBefore: sync.stopBefore,
      });
    } catch (error) {
      // A reader's own store (the catalogue's cache table) refusing a write.
      // Names only, the cause's too (a throttle or an item too large): a
      // message may quote what it was given
      console.error(
        `[${reader.label}] page ${sync.page} could not be read (${errorNames(error)}) | User: ${userId}`,
      );
      read = null;
    }
    if (session.secret !== kept) {
      if (!(await keepSecret(run, sync, secret, session.secret))) {
        return 'stale';
      }
      kept = session.secret;
    }
    if (read === null) {
      return strike(run, sync, 'failed');
    }
    if (!read.ok) {
      return onReadFailure(
        run,
        read.busy ? withBusy(sync, read.busy) : sync,
        read,
      );
    }
    if ('walking' in read) {
      const stalls = read.stalled ? (sync.stalls ?? 0) + 1 : undefined;
      const walked = { ...sync, cursor: read.walking, stalls };
      if (stalls !== undefined && stalls >= MAX_STALLS) {
        return onReadFailure(run, walked, readFailure('unavailable'));
      }
      // Out of time on the way to the page: the next step walks on from here
      return (await checkpointSync(userId, service, walked))
        ? 'continue'
        : 'stale';
    }
    if (sync.stalls !== undefined) {
      sync = { ...sync, stalls: undefined };
    }
    const { answered, entries, invalid, more = false, shows } = read.page;
    sync = withAnswered(sync, answered);
    if (shows) {
      sync = { ...sync, shows: rememberShows(sync.shows, shows, Date.now()) };
    }
    if (entries.length === 0 && invalid > 0 && !more) {
      return onReadFailure(run, sync, readFailure('changed'));
    }
    if (invalid > 0) {
      console.warn(
        `[${reader.label}] ${invalid} entries left out (outside the known shape, or not to be looked up now) | User: ${userId} | Page: ${sync.page}`,
      );
    }
    if (entries.length === 0 && !more) {
      // The end read fine: strikes from refusals on the way don't follow it
      // into the review re-check
      return { ...sync, recheckFrom: null, strikes: 0 };
    }
    let result: PageResult | 'stale';
    try {
      result = await syncEntries(run, sync, entries, match, Date.now());
    } catch (error) {
      // Read the page again later: no entry is kept as "not found" for a
      // catalogue outage
      console.error(
        `[${reader.label}] page ${sync.page} failed | User: ${userId}`,
        error,
      );
      return strike(run, sync, 'failed');
    }
    if (result === 'stale') {
      return 'stale';
    }
    // The page and its cursor move on together
    sync = {
      ...result.sync,
      cursor: read.next,
      invalid: result.sync.invalid + invalid,
    };
    if (result.reachedEnd) {
      return { ...sync, recheckFrom: null };
    }
    if (!(await checkpointSync(userId, service, sync))) {
      return 'stale';
    }
    await deps.pause();
  }
  return 'continue';
};

/** Open review entries re-matched per page of the re-check */
const RECHECK_PAGE = 25;

/** A catalogue failure throws, closing nothing */
const recheckPage = async (
  run: Run,
  sync: StoredSync,
  entries: ReadonlyArray<OpenEntry>,
  match: Match,
  now: number,
): Promise<StoredSync> => {
  const { service, userId } = run;
  const toWrite: Array<Readonly<{ item: ImportBatch[number]; key: string }>> =
    [];
  const unusable: string[] = [];
  const matched: MatchedTitle[] = [];
  for (const entry of entries) {
    // A suggestion matches by construction, and a guessed name's match is a
    // guess: only the viewer marks either
    if (
      entry.chainId === sync.chainId ||
      entry.kind === 'looks-watched' ||
      entry.guessed
    ) {
      continue;
    }
    if (!namesEpisode(entry.row)) {
      unusable.push(entry.key);
      continue;
    }
    const result = await match(entry.row);
    // A remembered wrong match stays open, for the viewer to pick
    if (
      result.kind === 'matched' &&
      !run.isNotThisShow(entry.row.title, result.tvSeries.id)
    ) {
      matched.push({
        seriesId: result.tvSeries.id,
        serviceTitle: entry.row.title,
      });
      toWrite.push({
        item: importItemOf(result, entry.watchedAt, now),
        key: entry.key,
      });
    }
  }
  const counts = await writeMatches(
    run,
    sync,
    toWrite.map(({ item }) => item),
    (from, count) =>
      closeUnresolved(
        userId,
        service,
        toWrite.slice(from, from + count).map(({ key }) => key),
        'resolvedAt',
        now,
      ),
  );
  await closeUnresolved(userId, service, unusable, 'dismissedAt', now);
  await keepMatchedTitles(userId, service, matched);
  return { ...sync, ...counts, strikes: 0 };
};

/** Longer than from one night's sync to the next: it had stopped */
const GAP_MS = 26 * 60 * 60 * 1000;

/**
 * A first sync that is in, or one that runs again after it had stopped: what
 * it has to say, if anything, is decided when it goes out
 * (lib/notify/eventMessages.ts). The history is in either way.
 */
const tellSyncDone = async (
  userId: string,
  { lastSyncedAt, service }: Connection,
  { chainId, nightly, seriesIds, written }: StoredSync,
) => {
  const now = Date.now();
  const event: NotifyEvent | null =
    lastSyncedAt === null
      ? {
          episodes: written,
          kind: 'first-sync',
          seriesIds: seriesIds ?? [],
          service,
        }
      : now - lastSyncedAt > GAP_MS
        ? {
            episodes: written,
            kind: 'sync-back',
            nightly: Boolean(nightly),
            service,
            since: lastSyncedAt,
          }
        : null;
  if (event) {
    await orLeaveOut('Notify: sync done', () =>
      addEvent(userId, `${service}#${chainId}`, event, now),
    );
  }
};

const finish = async (
  run: Run,
  connection: Connection,
  sync: StoredSync,
  recheckedWith?: number,
): Promise<SyncOutcome> => {
  const finished = { ...sync, recheckFrom: undefined };
  if (
    !(await finishSync(
      run.userId,
      run.service,
      finished,
      connection.syncedThrough,
      recheckedWith,
    ))
  ) {
    return 'stale';
  }
  logRunEnd(run, finished, null, 'end');
  await tellSyncDone(run.userId, connection, finished);
  return 'done';
};

/**
 * Re-matches the review list so entries an older matcher couldn't settle are
 * written once it can. Once per `MATCHER_VERSION`: today's matcher already
 * read every entry kept since its last re-check.
 */
const recheckReview = async (
  run: Run,
  connection: Connection,
  start: StoredSync,
  match: Match,
  hasTime: () => boolean,
): Promise<SyncOutcome | 'continue'> => {
  const { reader, service, userId } = run;
  if (connection.recheckedWith === MATCHER_VERSION) {
    return finish(run, connection, start);
  }
  let sync = start;
  while (hasTime()) {
    const { entries, nextCursor } = await openEntriesAfter(
      userId,
      service,
      sync.recheckFrom ?? null,
      RECHECK_PAGE,
    );
    try {
      sync = await recheckPage(run, sync, entries, match, Date.now());
    } catch (error) {
      console.error(
        `[${reader.label}] review re-check failed | User: ${userId}`,
        error,
      );
      return strike(run, sync, 'failed');
    }
    if (nextCursor === null) {
      return finish(run, connection, sync, MATCHER_VERSION);
    }
    sync = { ...sync, recheckFrom: nextCursor };
    if (!(await checkpointSync(userId, service, sync))) {
      return 'stale';
    }
  }
  return (await checkpointSync(userId, service, sync)) ? 'continue' : 'stale';
};

/**
 * Only the run that holds the claim (`runId`), on the step the message is
 * for, does anything. A step that goes on later moves the run to the next
 * step first; the caller queues the message for it (`nextStep`).
 */
export const runSync = async (
  message: ConnectionSyncMessage,
  hasTime: () => boolean,
  overrides: Partial<SyncDeps> = {},
): Promise<SyncOutcome | 'continue'> => {
  const outcome = await runStep(message, hasTime, overrides);
  if (outcome !== 'continue' && typeof outcome !== 'object') {
    return outcome;
  }
  const { runId, service, step = 0, userId } = message;
  return (await advanceStep(userId, service, runId, step)) ? outcome : 'stale';
};

export const nextStep = (
  message: ConnectionSyncMessage,
): ConnectionSyncMessage => ({ ...message, step: (message.step ?? 0) + 1 });

const runStep = async (
  { runId, service, step = 0, userId }: ConnectionSyncMessage,
  hasTime: () => boolean,
  overrides: Partial<SyncDeps> = {},
): Promise<SyncOutcome | 'continue'> => {
  const deps = { ...defaultDeps, ...overrides };
  // Strong: the claim (or a continue hop's renewed secret) may have been
  // written a moment ago
  const connection = await getConnection(userId, service, true);
  const sync = connection?.sync;
  if (
    !connection ||
    !sync ||
    sync.runId !== runId ||
    (sync.step ?? 0) !== step ||
    sync.state === 'ok' ||
    sync.state === 'failed'
  ) {
    return 'stale';
  }
  const run: Run = {
    isNotThisShow: await notThisShowOf(userId, service),
    reader: deps.readerOf(service),
    service,
    userId,
  };
  const { match } = createEpisodeMatcher(deps.catalog);
  const started =
    run.reader.nightly === 'candidates'
      ? decideSweep(
          sync,
          { syncedThrough: connection.syncedThrough, userId },
          Date.now(),
        )
      : sync;
  const read =
    started.recheckFrom === undefined
      ? await asBrowser(connection.userAgent, () =>
          readHistory(run, connection, started, match, hasTime, deps),
        )
      : started;
  if (isOutcome(read)) {
    return read;
  }
  return recheckReview(run, connection, read, match, hasTime);
};
