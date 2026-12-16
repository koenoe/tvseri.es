import { GetItemCommand, UpdateItemCommand } from '@aws-sdk/client-dynamodb';
import { KMSClient } from '@aws-sdk/client-kms';
import { unmarshall } from '@aws-sdk/util-dynamodb';
import { type Catalog, MATCHER_VERSION } from '@tvseri.es/import';
import { fakeKms } from '@tvseri.es/utils/fakeKms';
import { decryptSecret, encryptSecret } from '@tvseri.es/utils/sealedSecret';
import fc from 'fast-check';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readShow } from '@/lib/catalogue';
import type {
  HistoryEntry,
  PageRead,
  ReadFailure,
  ServiceReader,
} from '@/lib/connections/reader';
import type { SyncOutcome } from '@/lib/connections/sync';
import {
  getConnection,
  type StoredSync,
  saveConnection,
} from '@/lib/db/connections';
import { rememberNotThisShow } from '@/lib/db/connections/notThisShow';
import { claimSync, type SyncScope } from '@/lib/db/connections/sync';
import { listUnresolved } from '@/lib/db/connections/unresolved';
import { seasonForMark } from '@/lib/marking/catalog';
import { searchTvSeries } from '@/lib/tmdb/discover';
import { db } from './db';
import { onTmdb } from './fakeHttp';
import { fakeProviderCatalogue, fakeShow } from './fixtures/tmdb';
import { request } from './request';
import { seedUser, USER_ID } from './seed';
import { runSync } from './syncStep';

/**
 * The sync loop over generated histories and generated trouble: refusals,
 * steps out of time, catalogue failures and a run that dies between a page's
 * writes and its checkpoint. Whatever the trouble, the chain ends where one
 * clean run ends, and counts each entry once.
 */

vi.mock('@tvseri.es/utils', async (original) => ({
  ...(await original<typeof import('@tvseri.es/utils')>()),
  sleep: async () => {},
}));

fc.configureGlobal({ seed: 20261130 });

const DAY = 86_400_000;
const NOW = Date.now();
const STALE_MS = 20 * 60_000;
const PROFILE = 'PROFILE';
const START_SECRET = 'session-0';

type Kind = 'ep1' | 'ep2' | 'ep3' | 'nowhere' | 'film';

type Planned = Readonly<{
  kind: Kind;
  /** Days back from now: entries come newest first */
  daysBack: number;
  unfinished: boolean;
  /** Marked watched by hand in the service's app: dated when marked */
  marked?: boolean;
}>;

const entryOf = (planned: Planned, index: number): HistoryEntry => {
  const key = `k${index}`;
  const watchedAt = NOW - planned.daysBack * DAY;
  const unfinished = planned.unfinished ? { unfinished: true as const } : {};
  const marked = planned.marked ? { marked: true as const } : {};
  if (planned.kind === 'film') {
    return { key, row: null, watchedAt, ...unfinished, ...marked };
  }
  const nowhere = planned.kind === 'nowhere';
  return {
    key,
    row: {
      episode: nowhere ? 'Pilot' : `Episode ${planned.kind.slice(2)}`,
      index: 0,
      season: 'Season 1',
      title: nowhere ? 'Nowhere' : 'Show One',
      watchedAt,
    },
    watchedAt,
    ...unfinished,
    ...marked,
  };
};

type History = Readonly<{
  entries: ReadonlyArray<HistoryEntry>;
  pages: ReadonlyArray<ReadonlyArray<HistoryEntry>>;
}>;

const historyArb = (withUnfinished: boolean): fc.Arbitrary<History> =>
  fc
    .array(
      fc.record({
        gap: fc.integer({ max: 3, min: 1 }),
        kind: fc.constantFrom<Kind>('ep1', 'ep2', 'ep3', 'nowhere', 'film'),
        marked: fc.boolean(),
        unfinished: withUnfinished ? fc.boolean() : fc.constant(false),
      }),
      { maxLength: 10 },
    )
    .chain((raw) => {
      let daysBack = 0;
      const entries = raw.map((entry, index) => {
        daysBack += entry.gap;
        return entryOf({ ...entry, daysBack }, index);
      });
      // 0: a page with no entries but more after it (iPlayer's unwatched plays)
      return fc
        .array(fc.integer({ max: 4, min: 0 }), {
          maxLength: entries.length,
          minLength: entries.length,
        })
        .map((sizes) => {
          const pages: HistoryEntry[][] = [];
          let at = 0;
          for (const size of sizes) {
            if (at >= entries.length) {
              break;
            }
            pages.push(entries.slice(at, at + size));
            at += size;
          }
          if (at < entries.length) {
            pages.push(entries.slice(at));
          }
          return { entries, pages };
        });
    });

/** What goes wrong on the n-th page read of the whole chain */
type Trouble =
  | Readonly<{ kind: 'refuse'; retryAfter?: number }>
  | Readonly<{ kind: 'out-of-time' }>
  /** The catalogue fails on this page, after `after` lookups that answer */
  | Readonly<{ kind: 'catalogue'; after: number }>
  | Readonly<{ kind: 'die' }>;

const troubleArb: fc.Arbitrary<ReadonlyMap<number, Trouble>> = fc
  .array(
    fc.tuple(
      fc.integer({ max: 7, min: 0 }),
      fc.oneof(
        fc.record(
          {
            kind: fc.constant('refuse' as const),
            retryAfter: fc.integer({ max: 3600, min: 60 }),
          },
          { requiredKeys: ['kind'] },
        ),
        fc.constant({ kind: 'out-of-time' as const }),
        fc.record({
          after: fc.nat({ max: 3 }),
          kind: fc.constant('catalogue' as const),
        }),
        fc.constant({ kind: 'die' as const }),
        fc.constant({ kind: 'die' as const }),
      ),
    ),
    { maxLength: 6 },
  )
  .map((list) => new Map(list));

/** What a chain left: compared between a troubled run and a clean one */
type Outcome = Readonly<{
  marks: ReadonlyArray<string>;
  review: ReadonlyArray<string>;
  secret: string;
  sync: Readonly<Record<string, unknown>>;
  syncedThrough: number | null | undefined;
  unfinished: ReadonlyArray<string>;
}>;

type Checkpoint = Readonly<{
  chainId: string;
  page: number;
  runId: string;
  state: StoredSync['state'];
  strikes: number;
}>;

const realCatalog: Catalog = {
  getSeason: seasonForMark,
  getTvSeries: (id) => readShow(id, 'mark'),
  searchTvSeries: (title) => searchTvSeries(title),
};

const seedConnection = async (sync?: StoredSync) => {
  await saveConnection({
    createdAt: NOW - 100 * DAY,
    lastSyncedAt: null,
    latestEpisodeTitle: null,
    latestTitle: null,
    latestWatchedAt: null,
    profileId: PROFILE,
    profileName: null,
    secret: await encryptSecret(USER_ID, 'netflix', START_SECRET),
    service: 'netflix',
    status: 'ok',
    total: null,
    userAgent: null,
    userId: USER_ID,
    via: 'extension',
  });
  if (sync) {
    // The run on its own item, its id on the connection
    const [item] = db
      .dump('Connections')
      .filter((row) => row.sk === 'SERVICE#netflix');
    db.seed('Connections', [
      { ...item, syncRunId: sync.runId },
      {
        pk: `USER#${USER_ID}`,
        service: 'netflix',
        sk: 'SYNC#netflix',
        sync,
        userId: USER_ID,
      },
    ]);
  }
};

const claim = async (scope?: SyncScope, now = Date.now()) => {
  const connection = await getConnection(USER_ID, 'netflix', true);
  const claimed = await claimSync(
    USER_ID,
    'netflix',
    connection ?? {},
    scope,
    now,
  );
  if (!claimed) {
    throw new Error('the claim was refused');
  }
  return { runId: claimed.runId, service: 'netflix' as const, userId: USER_ID };
};

type Drive = Readonly<{
  checkpoints: ReadonlyArray<Checkpoint>;
  /** Page reads that didn't come with the cursor the page before gave */
  lostCursors: number;
  latest: string;
  kmsCalls: ReadonlyArray<number>;
  outcome: Outcome;
  laters: ReadonlyArray<Readonly<{ expected: number; got: number }>>;
}>;

/**
 * Runs a chain to its end as SQS and the viewer would: a `later` or
 * `continue` sends the same message again, a failed run gets Sync now, and
 * a run that died is claimed again once quiet past the stale limit.
 */
const drive = async (
  history: History,
  trouble: ReadonlyMap<number, Trouble>,
  scope: SyncScope | undefined,
): Promise<Drive> => {
  let reads = 0;
  let outOfTime = false;
  /** Lookups that still answer before the catalogue fails (null: it works) */
  let catalogueFailsIn: number | null = null;
  let dieAtCheckpoint = false;
  let renewals = 0;
  /** The session as the service last left it */
  let latest = START_SECRET;
  let pendingRetryAfter: number | undefined | null = null;
  let lostCursors = 0;
  const checkpoints: Checkpoint[] = [];
  const laters: Array<Readonly<{ expected: number; got: number }>> = [];

  const reader: ServiceReader = {
    label: 'PROPERTY',
    link: async () => ({ ok: false, reason: 'read-failed' }),
    open: async (secret) => {
      let current = secret;
      return {
        ok: true,
        session: {
          readPage: async (page, options): Promise<PageRead | ReadFailure> => {
            const at = reads;
            reads += 1;
            // A cursor service: each page names the next, which the sync
            // keeps and hands back, across runs too
            if (page > 0 && options?.from?.token !== `t${page}`) {
              lostCursors += 1;
            }
            // The service renews the session on some reads
            if (at % 3 === 1) {
              renewals += 1;
              current = `session-${renewals}`;
              latest = current;
            }
            const happens = trouble.get(at);
            if (happens?.kind === 'refuse') {
              pendingRetryAfter = happens.retryAfter;
              return {
                ok: false,
                reason: 'unavailable',
                ...(happens.retryAfter !== undefined && {
                  retryAfterSeconds: happens.retryAfter,
                }),
              };
            }
            if (happens?.kind === 'out-of-time') {
              outOfTime = true;
            } else if (happens?.kind === 'catalogue') {
              catalogueFailsIn = happens.after;
            } else if (happens?.kind === 'die') {
              dieAtCheckpoint = true;
            }
            return {
              next: { page: page + 1, token: `t${page + 1}` },
              ok: true,
              page: {
                entries: history.pages[page] ?? [],
                invalid: 0,
                more: page < history.pages.length,
              },
            };
          },
          get secret() {
            return current;
          },
        },
      };
    },
    watchProvider: { id: 99, logo: '', logoPath: '/x.jpg', name: 'Fake' },
  };

  const lookup = () => {
    if (catalogueFailsIn === 0) {
      catalogueFailsIn = null;
      throw new Error('TMDB is down');
    }
    if (catalogueFailsIn !== null) {
      catalogueFailsIn -= 1;
    }
  };
  const catalog: Catalog = {
    getSeason: (...args) => {
      lookup();
      return realCatalog.getSeason(...args);
    },
    getTvSeries: (id) => {
      lookup();
      return realCatalog.getTvSeries(id);
    },
    searchTvSeries: (title) => {
      lookup();
      return realCatalog.searchTvSeries(title);
    },
  };

  const send = db.send.bind(db);
  const spy = vi.spyOn(db, 'send').mockImplementation(async (command) => {
    if (
      command instanceof UpdateItemCommand &&
      command.input.UpdateExpression === 'SET sync = :sync' &&
      command.input.ExpressionAttributeValues?.[':sync']
    ) {
      const sync = unmarshall(command.input.ExpressionAttributeValues)[
        ':sync'
      ] as StoredSync;
      if (sync.state === 'running' && dieAtCheckpoint) {
        dieAtCheckpoint = false;
        throw new Error('the Lambda died');
      }
      const result = await send(command);
      checkpoints.push({
        chainId: sync.chainId,
        page: sync.page,
        runId: sync.runId,
        state: sync.state,
        strikes: sync.strikes,
      });
      return result;
    }
    return send(command);
  });
  const kms = vi.mocked(KMSClient.prototype.send);
  const kmsCalls: number[] = [];

  try {
    let message = await claim(scope);
    let done = false;
    let skew = 0;
    for (let step = 0; step < 80 && !done; step += 1) {
      outOfTime = false;
      pendingRetryAfter = null;
      const kmsBefore = kms.mock.calls.length;
      let outcome: SyncOutcome | 'continue';
      try {
        outcome = await runSync(message, () => !outOfTime, {
          catalog,
          pause: async () => {},
          readerOf: () => reader,
        });
      } catch {
        // Died mid-step: quiet past the limit, the next Sync now carries on
        kmsCalls.push(kms.mock.calls.length - kmsBefore);
        // (each death later than the claim before it, which may be ahead of now)
        skew += STALE_MS + 60_000;
        message = await claim(undefined, Date.now() + skew);
        continue;
      }
      kmsCalls.push(kms.mock.calls.length - kmsBefore);
      if (outcome === 'done') {
        done = true;
      } else if (outcome === 'failed') {
        message = await claim();
      } else if (outcome === 'stale') {
        throw new Error('a run lost its claim with nobody else claiming');
      } else if (outcome !== 'continue') {
        if (pendingRetryAfter !== null) {
          laters.push({
            expected: Math.min(pendingRetryAfter ?? 300, 900),
            got: outcome.later,
          });
        }
      }
    }
    if (!done) {
      throw new Error('the chain never finished');
    }
  } finally {
    spy.mockRestore();
  }

  const connection = await getConnection(USER_ID, 'netflix', true);
  const sync = connection?.sync as StoredSync;
  const watched = db.dump('Watched') as Array<
    Readonly<{
      episodeNumber?: number;
      importId?: string;
      seasonNumber?: number;
      seriesId?: number;
      watchedAt?: number;
    }>
  >;
  const marks = watched
    .filter((item) => item.episodeNumber !== undefined)
    .map(
      (item) =>
        `${item.seriesId}:${item.seasonNumber}:${item.episodeNumber}@${item.watchedAt}|${String(item.importId).startsWith('netflix-sync:')}`,
    )
    .sort();
  const review = (await listUnresolved(USER_ID, 'netflix', null)).items
    .map((item) => `${item.key}:${item.kind}`)
    .sort();
  return {
    checkpoints,
    kmsCalls,
    laters,
    latest,
    lostCursors,
    outcome: {
      marks,
      review,
      secret: await decryptSecret(USER_ID, 'netflix', connection?.secret ?? ''),
      sync: {
        films: sync.films,
        notThisShow: sync.notThisShow,
        skipped: sync.skipped,
        state: sync.state,
        unresolved: sync.unresolved,
        unresolvedOverflow: sync.unresolvedOverflow,
        written: sync.written,
      },
      syncedThrough: connection?.syncedThrough,
      unfinished: (sync.unfinished ?? []).map(
        (play) =>
          `${play.key}:${play.seasonNumber}:${play.episodeNumber}@${play.watchedAt}`,
      ),
    },
  };
};

const fresh = async (notThisShow: boolean) => {
  db.reset();
  seedUser({ role: 'admin' });
  await seedConnection();
  if (notThisShow) {
    await rememberNotThisShow(USER_ID, 'netflix', 1, ['Show One'], NOW);
  }
};

/** The entries a run reads: up to the first one older than the cut-off */
const inScope = (history: History, since: number | null) => {
  const out: HistoryEntry[] = [];
  for (const entry of history.entries) {
    if (since !== null && entry.watchedAt < since) {
      break;
    }
    out.push(entry);
  }
  return out;
};

/**
 * The counts of one clean read of finished entries, worked out by hand: an
 * episode's first play writes it, a play on a later page is already watched
 * (skipped), and a second play on the same page counts nowhere
 */
const expectedOf = (
  history: History,
  since: number | null,
  notThisShow: boolean,
) => {
  const scope = new Set(inScope(history, since));
  const marked = new Map<string, number>();
  let films = 0;
  let unresolved = 0;
  let rejected = 0;
  let written = 0;
  let skipped = 0;
  for (const page of history.pages) {
    const onPage = new Set<string>();
    for (const entry of page.filter((entry) => scope.has(entry))) {
      if (!entry.row) {
        films += 1;
      } else if (entry.row.title === 'Nowhere') {
        unresolved += 1;
      } else if (notThisShow) {
        rejected += 1;
      } else {
        const episode = String(entry.row.episode).slice('Episode '.length);
        // A page's batch takes an episode once: a second play of it on the
        // same page counts nowhere (reported: it is skipped on a later page)
        if (onPage.has(episode)) {
          continue;
        }
        onPage.add(episode);
        if (marked.has(episode)) {
          skipped += 1;
        } else {
          written += 1;
          marked.set(episode, entry.watchedAt);
        }
      }
    }
  }
  // A hand mark is dated when it was marked, not watched: it never moves
  // where the next sync starts (past bug 99590eba4)
  const newest = Math.max(
    0,
    ...[...scope]
      .filter((entry) => !entry.marked)
      .map(({ watchedAt }) => watchedAt),
  );
  return {
    marks: [...marked]
      .map(([episode, at]) => `1:1:${episode}@${at}|true`)
      .sort(),
    // Every page read, the one holding the cut-off too
    pages: (() => {
      const cut = history.pages.findIndex((page) =>
        page.some((entry) => !scope.has(entry)),
      );
      return cut === -1 ? history.pages.length : cut + 1;
    })(),
    review: [...scope]
      .filter((entry) => entry.row?.title === 'Nowhere')
      .map(({ key }) => `${key}:series-not-found`)
      .sort(),
    sync: {
      films,
      notThisShow: rejected,
      skipped,
      state: 'ok',
      unresolved,
      unresolvedOverflow: 0,
      written,
    },
    syncedThrough: Math.max(newest, since ?? 0) || null,
  };
};

beforeEach(() => {
  // Every failed page and finished run logs a line: thousands here
  for (const level of ['error', 'log', 'warn'] as const) {
    vi.spyOn(console, level).mockImplementation(() => {});
  }
  fakeKms();
  // The fake reader's service, in TMDB's list
  fakeProviderCatalogue([{ id: 99, logoPath: '/x.jpg', name: 'Fake' }]);
  fakeShow({
    id: 1,
    name: 'Show One',
    seasons: [{ airDate: '2020-01-01', episodes: 3 }],
  });
  onTmdb(
    '/search/tv',
    { results: [{ id: 1, name: 'Show One', poster_path: '/1.jpg' }] },
    { query: { query: 'show one' } },
  );
  onTmdb('/search/tv', { results: [] }, { query: { query: 'nowhere' } });
});

/**
 * Within a chain the page never goes back nor skips one; a page read clears
 * the strikes, a refusal adds one
 */
const expectCheckpointRules = (checkpoints: ReadonlyArray<Checkpoint>) => {
  for (let at = 1; at < checkpoints.length; at += 1) {
    const before = checkpoints[at - 1] as Checkpoint;
    const now = checkpoints[at] as Checkpoint;
    if (now.chainId !== before.chainId) {
      continue;
    }
    expect(now.page - before.page).toBeGreaterThanOrEqual(0);
    expect(now.page - before.page).toBeLessThanOrEqual(1);
    // Here a run fails only on its third strike in a row, keeping the count
    // it had (the next run starts at none)
    if (now.state === 'failed') {
      expect(now.runId).toBe(before.runId);
      expect([before.strikes, now.strikes]).toEqual([2, 2]);
      continue;
    }
    if (now.state !== 'running') {
      continue;
    }
    if (now.page > before.page) {
      expect(now.strikes).toBe(0);
    } else if (now.runId === before.runId && now.strikes > 0) {
      expect(now.strikes).toBe(before.strikes + 1);
    }
  }
};

/**
 * The card reads a service's plays from the newest play its runs read down
 * (routes/me/connections.ts): no play a sync chain wrote may be newer
 */
const expectMarksWithinThrough = async () => {
  const connection = await getConnection(USER_ID, 'netflix', true);
  const through = Math.max(
    connection?.latestPlay ?? 0,
    connection?.syncedThrough ?? 0,
    connection?.sync?.latestPlay ?? 0,
    connection?.sync?.newest ?? 0,
  );
  for (const mark of db.dump('Watched')) {
    if (String(mark.importId ?? '').startsWith('netflix-sync:')) {
      expect(Number(mark.watchedAt)).toBeLessThanOrEqual(through);
    }
  }
};

const sinceArb = fc.option(fc.integer({ max: 20, min: 0 }), { nil: null });

describe('a sync chain (property)', () => {
  it('counts each finished entry once and ends where the history says, whatever goes wrong on the way', async () => {
    await fc.assert(
      fc.asyncProperty(
        historyArb(false),
        troubleArb,
        sinceArb,
        fc.boolean(),
        async (history, trouble, sinceDays, notThisShow) => {
          await fresh(notThisShow);
          const since = sinceDays === null ? null : NOW - sinceDays * DAY;
          const scope = sinceDays === null ? undefined : { since };
          const {
            checkpoints,
            kmsCalls,
            laters,
            latest,
            lostCursors,
            outcome,
          } = await drive(history, trouble, scope);
          expect(lostCursors).toBe(0);
          const expected = expectedOf(history, since, notThisShow);
          expect(outcome.sync).toEqual(expected.sync);
          expect(outcome.marks).toEqual(expected.marks);
          expect(outcome.review).toEqual(expected.review);
          expect(outcome.syncedThrough).toBe(expected.syncedThrough);
          // The session the service renewed last is the one stored
          expect(outcome.secret).toBe(latest);
          const final = await getConnection(USER_ID, 'netflix', true);
          expect(final?.sync?.page).toBe(expected.pages);
          await expectMarksWithinThrough();
          // One KMS call a step, however often the session was renewed
          for (const calls of kmsCalls) {
            expect(calls).toBeLessThanOrEqual(1);
          }
          for (const { expected: delay, got } of laters) {
            expect(got).toBe(delay);
          }
          expectCheckpointRules(checkpoints);
        },
      ),
      { numRuns: 40 },
    );
  });

  it('import-42: a hand-marked entry is written but never moves where the next sync starts', async () => {
    await fc.assert(
      fc.asyncProperty(
        historyArb(false),
        sinceArb,
        async (history, sinceDays) => {
          await fresh(false);
          const since = sinceDays === null ? null : NOW - sinceDays * DAY;
          const scope = sinceDays === null ? undefined : { since };
          const { outcome } = await drive(history, new Map(), scope);
          const real = inScope(history, since)
            .filter((entry) => !entry.marked)
            .map(({ watchedAt }) => watchedAt);
          expect(outcome.syncedThrough).toBe(
            Math.max(0, since ?? 0, ...real) || null,
          );
        },
      ),
      { numRuns: 30 },
    );
  });

  it('fails a run on its third refusal in a row, and clears the strikes on any page that reads, the empty end included', async () => {
    await fc.assert(
      fc.asyncProperty(
        historyArb(false),
        fc.nat(),
        fc.integer({ max: 3, min: 1 }),
        fc.boolean(),
        async (history, at, refusals, endsOutOfTime) => {
          await fresh(false);
          // A clean run reads every page, then the empty one past them (the
          // end, often): the service refuses one of those reads some times
          // in a row, then answers, perhaps as time runs out
          const read = at % (history.pages.length + 1);
          const trouble = new Map<number, Trouble>(
            Array.from({ length: refusals }, (_, n): [number, Trouble] => [
              read + n,
              { kind: 'refuse' },
            ]),
          );
          if (endsOutOfTime) {
            trouble.set(read + refusals, { kind: 'out-of-time' });
          }
          const { checkpoints, outcome } = await drive(
            history,
            trouble,
            undefined,
          );
          expectCheckpointRules(checkpoints);
          expect(
            checkpoints.filter(({ state }) => state === 'failed'),
          ).toHaveLength(refusals === 3 ? 1 : 0);
          expect(outcome.sync).toEqual(expectedOf(history, null, false).sync);
          await expectMarksWithinThrough();
        },
      ),
      { numRuns: 30 },
    );
  });

  it('ends a troubled chain exactly where one clean run ends, unfinished plays included', async () => {
    await fc.assert(
      fc.asyncProperty(
        historyArb(true),
        troubleArb,
        fc.boolean(),
        async (history, trouble, notThisShow) => {
          await fresh(notThisShow);
          const clean = (await drive(history, new Map(), undefined)).outcome;
          await fresh(notThisShow);
          const troubled = (await drive(history, trouble, undefined)).outcome;
          expect({ ...troubled, secret: null }).toEqual({
            ...clean,
            secret: null,
          });

          // Nothing only played partway is marked, counted or kept as a
          // match problem; at most it is suggested
          const finished = new Set(
            history.entries
              .filter((entry) => !entry.unfinished && entry.row)
              .map((entry) => `${entry.row?.episode}@${entry.watchedAt}`),
          );
          for (const mark of troubled.marks) {
            const [, , episode, at] = mark.split(/[:@|]/);
            expect(finished.has(`Episode ${episode}@${at}`)).toBe(true);
          }
          const unfinished = new Set(
            history.entries
              .filter((entry) => entry.unfinished)
              .map(({ key }) => key),
          );
          for (const item of troubled.review) {
            const [key, kind] = item.split(':');
            expect(unfinished.has(key as string)).toBe(
              kind === 'looks-watched',
            );
          }
          // The waiting list: one reading per play, newest first, at most
          // 50, nothing already suggested or marked
          const waiting = troubled.unfinished.map((item) => {
            const [key, season, rest] = item.split(':');
            const [episode, at] = (rest ?? '').split('@');
            return { at: Number(at), episode, key: key as string, season };
          });
          expect(new Set(waiting.map(({ key }) => key)).size).toBe(
            waiting.length,
          );
          expect(waiting.map(({ at }) => at)).toEqual(
            waiting.map(({ at }) => at).sort((a, b) => b - a),
          );
          expect(waiting.length).toBeLessThanOrEqual(50);
          for (const play of waiting) {
            expect(Number(play.season)).toBeGreaterThan(0);
            expect(troubled.review).not.toContain(`${play.key}:looks-watched`);
            expect(
              troubled.marks.some((mark) =>
                mark.startsWith(`1:${play.season}:${play.episode}@`),
              ),
            ).toBe(false);
          }
          const counted = troubled.sync as Readonly<Record<string, number>>;
          const finishedInShape = history.entries.filter(
            (entry) => !entry.unfinished,
          );
          expect(
            (counted.films ?? 0) +
              (counted.notThisShow ?? 0) +
              (counted.written ?? 0) +
              (counted.skipped ?? 0),
          ).toBeLessThanOrEqual(finishedInShape.length);
        },
      ),
      { numRuns: 40 },
    );
  });
});

/** The same entries on other pages: a service pages its history as it likes */
const repaged = (
  entries: ReadonlyArray<HistoryEntry>,
  sizes: ReadonlyArray<number>,
): History => {
  const pages: HistoryEntry[][] = [];
  let at = 0;
  for (const size of sizes) {
    if (at >= entries.length) {
      break;
    }
    pages.push(entries.slice(at, at + size));
    at += size;
  }
  if (at < entries.length) {
    pages.push(entries.slice(at));
  }
  return { entries, pages };
};

describe('a sync run again over the same history (import-41)', () => {
  it('writes nothing new: Watched and the review list stay exactly as the first chain left them', async () => {
    await fc.assert(
      fc.asyncProperty(
        historyArb(true),
        fc.array(fc.integer({ max: 4, min: 1 }), { maxLength: 10 }),
        // each run: its own (a first one reads it all, a later one from the
        // last synced watch), or Everything (after a reconnect)
        fc.constantFrom<SyncScope | undefined>(undefined, { since: null }),
        fc.constantFrom<SyncScope | undefined>(undefined, { since: null }),
        troubleArb,
        async (history, sizes, first, again, trouble) => {
          await fresh(false);
          await drive(history, new Map(), first);
          const watched = db.dump('Watched');
          const review = (await listUnresolved(USER_ID, 'netflix', null)).items;

          const { outcome } = await drive(
            repaged(history.entries, sizes),
            trouble,
            again,
          );
          expect(db.dump('Watched')).toEqual(watched);
          expect(outcome.sync.written).toBe(0);
          expect(
            (await listUnresolved(USER_ID, 'netflix', null)).items,
          ).toEqual(review);
        },
      ),
      { numRuns: 30 },
    );
  });
});

describe('a play waiting from before Not this show (property)', () => {
  /** A title the viewer said is not Show One, after its play began waiting */
  const REJECTED = 'Show One Remastered';

  it('is never suggested once its title is remembered as not the show', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uniqueArray(
          fc.record({
            daysBack: fc.integer({ max: 9, min: 5 }),
            episode: fc.integer({ max: 2, min: 1 }),
            rejected: fc.boolean(),
          }),
          { maxLength: 3, minLength: 1, selector: ({ episode }) => episode },
        ),
        async (waiting) => {
          db.reset();
          seedUser({ role: 'admin' });
          const before: StoredSync = {
            chainId: 'earlier',
            error: null,
            films: 0,
            finishedAt: NOW - 4 * DAY,
            heartbeatAt: NOW - 4 * DAY,
            invalid: 0,
            newest: null,
            notThisShow: 0,
            page: 1,
            requestedAt: NOW - 4 * DAY,
            runId: 'earlier',
            skipped: 0,
            state: 'ok',
            stopBefore: null,
            strikes: 0,
            unfinished: waiting.map((play) => ({
              episodeNumber: play.episode,
              key: `w${play.episode}`,
              row: {
                episode: `Episode ${play.episode}`,
                season: 'Season 1',
                title: play.rejected ? REJECTED : 'Show One',
              },
              seasonNumber: 1,
              seriesId: 1,
              watchedAt: NOW - play.daysBack * DAY,
            })),
            unresolved: 0,
            unresolvedOverflow: 0,
            written: 0,
          };
          await seedConnection(before);
          await rememberNotThisShow(USER_ID, 'netflix', 1, [REJECTED], NOW);
          // A later episode, finished, under the title the viewer kept
          const later = entryOf(
            { daysBack: 1, kind: 'ep3', unfinished: false },
            0,
          );
          const { outcome } = await drive(
            { entries: [later], pages: [[later]] },
            new Map(),
            undefined,
          );
          expect(outcome.review).toEqual(
            waiting
              .filter((play) => !play.rejected)
              .map((play) => `w${play.episode}:looks-watched`)
              .sort(),
          );
        },
      ),
      { numRuns: 15 },
    );
  });
});

describe('Sync now (property)', () => {
  type Before = 'none' | 'ok' | 'failed' | 'live' | 'quiet';

  const syncOf = (before: Before): StoredSync | undefined =>
    before === 'none'
      ? undefined
      : {
          chainId: 'earlier',
          error: before === 'failed' ? 'rate-limited' : null,
          films: 0,
          finishedAt: null,
          heartbeatAt: before === 'quiet' ? NOW - 2 * STALE_MS : Date.now(),
          invalid: 0,
          newest: null,
          notThisShow: 0,
          page: 2,
          requestedAt: NOW - DAY,
          runId: 'earlier',
          since: NOW - 30 * DAY,
          skipped: 0,
          state: before === 'live' || before === 'quiet' ? 'running' : before,
          stopBefore: NOW - 30 * DAY,
          strikes: 0,
          unresolved: 0,
          unresolvedOverflow: 0,
          written: 0,
        };

  it('reads the connection strongly, refuses only a live run, and takes How far back only for a first sync', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom<Before>('none', 'ok', 'failed', 'live', 'quiet'),
        fc.boolean(),
        fc.option(fc.option(fc.integer({ max: 60, min: 1 }), { nil: null }), {
          nil: undefined,
        }),
        async (before, synced, sinceDays) => {
          db.reset();
          seedUser({ role: 'admin' });
          await seedConnection(syncOf(before));
          if (synced) {
            const [item] = db
              .dump('Connections')
              .filter((row) => row.sk === 'SERVICE#netflix');
            db.seed('Connections', [{ ...item, lastSyncedAt: NOW - DAY }]);
          }
          const since =
            sinceDays === undefined
              ? undefined
              : sinceDays === null
                ? null
                : NOW - sinceDays * DAY;
          db.calls.length = 0;
          const response = await request('/me/connections/netflix/sync', {
            as: USER_ID,
            method: 'POST',
            ...(since !== undefined && { body: { since } }),
          });
          for (const read of db.calls.filter(
            (command) =>
              command instanceof GetItemCommand &&
              command.input.TableName === 'Connections',
          )) {
            expect((read as GetItemCommand).input.ConsistentRead).toBe(true);
          }
          expect(response.status).toBe(before === 'live' ? 409 : 202);
          const stored = (await getConnection(USER_ID, 'netflix', true))?.sync;
          if (before === 'live') {
            expect(stored?.runId).toBe('earlier');
            return;
          }
          const first = !synced && before === 'none';
          const carried = before === 'failed' || before === 'quiet';
          expect(stored?.since).toBe(
            carried
              ? NOW - 30 * DAY
              : first && since !== undefined
                ? since
                : undefined,
          );
        },
      ),
      { numRuns: 60 },
    );
  });
});

describe('the review re-check (property)', () => {
  type Kept = Readonly<{
    episode: 'Episode 1' | 'Episode 2' | '';
    kind: 'series-not-found' | 'ambiguous' | 'looks-watched';
    own: boolean;
    title: 'Show One' | 'Nowhere';
  }>;

  it('writes and closes what today’s matcher settles, never the chain’s own, a suggestion or a remembered wrong match', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(
          fc.record({
            episode: fc.constantFrom(
              'Episode 1' as const,
              'Episode 2' as const,
              '' as const,
            ),
            kind: fc.constantFrom(
              'series-not-found' as const,
              'ambiguous' as const,
              'looks-watched' as const,
            ),
            own: fc.boolean(),
            title: fc.constantFrom('Show One' as const, 'Nowhere' as const),
          }),
          { maxLength: 8 },
        ),
        fc.boolean(),
        async (kept: ReadonlyArray<Kept>, notThisShow) => {
          db.reset();
          seedUser({ role: 'admin' });
          // A failed run of this chain kept some of them
          await seedConnection({
            chainId: 'this-chain',
            error: 'rate-limited',
            films: 0,
            finishedAt: NOW - DAY,
            heartbeatAt: NOW - DAY,
            invalid: 0,
            newest: null,
            notThisShow: 0,
            page: 0,
            requestedAt: NOW - DAY,
            runId: 'failed-run',
            skipped: 0,
            state: 'failed',
            stopBefore: null,
            strikes: 0,
            unresolved: 0,
            unresolvedOverflow: 0,
            written: 0,
          });
          const [item] = db
            .dump('Connections')
            .filter((row) => row.sk === 'SERVICE#netflix');
          db.seed('Connections', [
            { ...item, recheckedWith: MATCHER_VERSION - 1 },
            ...kept.map((entry, at) => ({
              chainId: entry.own ? 'this-chain' : 'long-ago',
              createdAt: NOW - DAY,
              kind: entry.kind,
              pk: `USER#${USER_ID}`,
              row: {
                episode: entry.episode,
                season: 'Season 1',
                title: entry.title,
              },
              sk: `UNRESOLVED#netflix#r${at}`,
              watchedAt: NOW - (at + 2) * DAY,
              ...(entry.kind === 'ambiguous' && { candidates: [] }),
              ...(entry.kind === 'looks-watched' && {
                after: { episodeNumber: 3, seasonNumber: 1 },
                episode: { episodeNumber: 1, seasonNumber: 1, title: 'E1' },
                series: {
                  id: 1,
                  network: null,
                  posterImage: null,
                  title: 'Show One',
                  year: null,
                },
              }),
            })),
            ...(kept.length > 0
              ? [
                  {
                    open: kept.length,
                    pk: `USER#${USER_ID}`,
                    sk: 'UNRESOLVEDCOUNT#netflix',
                  },
                ]
              : []),
          ]);
          if (notThisShow) {
            await rememberNotThisShow(USER_ID, 'netflix', 1, ['Show One'], NOW);
          }
          const { outcome } = await drive(
            { entries: [], pages: [] },
            new Map(),
            undefined,
          );

          const settled = (entry: Kept) =>
            !entry.own &&
            entry.kind !== 'looks-watched' &&
            entry.episode !== '' &&
            entry.title === 'Show One' &&
            !notThisShow;
          const dismissed = (entry: Kept) =>
            !entry.own &&
            entry.kind !== 'looks-watched' &&
            entry.episode === '';
          expect(outcome.review).toEqual(
            kept
              .flatMap((entry, at) =>
                settled(entry) || dismissed(entry)
                  ? []
                  : [`r${at}:${entry.kind}`],
              )
              .sort(),
          );
          // Each settled entry is written once: a later one of the same
          // episode is already watched
          const episodes = new Set(
            kept.filter(settled).map((entry) => entry.episode.slice(-1)),
          );
          expect(
            outcome.marks
              .map((mark) => mark.split(':')[2]?.split('@')[0])
              .sort(),
          ).toEqual([...episodes].sort());
          const final = await getConnection(USER_ID, 'netflix', true);
          expect(final?.recheckedWith).toBe(MATCHER_VERSION);
        },
      ),
      { numRuns: 40 },
    );
  });
});

describe('the waiting list (property)', () => {
  it('keeps no specials, one reading per play (the page’s), newest first, at most 50', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ max: 60, min: 0 }),
        fc.integer({ max: 3, min: 1 }),
        fc.boolean(),
        fc.nat(),
        async (carried, episode, finished, turn) => {
          db.reset();
          seedUser({ role: 'admin' });
          const waiting = (
            key: string,
            seriesId: number,
            seasonNumber: number,
            episodeNumber: number,
            daysBack: number,
          ) => ({
            episodeNumber,
            key,
            row: {
              episode: `Episode ${episodeNumber}`,
              season: `Season ${seasonNumber}`,
              title: 'Elsewhere',
            },
            seasonNumber,
            seriesId,
            watchedAt: NOW - daysBack * DAY,
          });
          await seedConnection({
            chainId: 'earlier',
            error: null,
            films: 0,
            finishedAt: NOW - DAY,
            heartbeatAt: NOW - DAY,
            invalid: 0,
            newest: null,
            notThisShow: 0,
            page: 1,
            requestedAt: NOW - DAY,
            runId: 'earlier',
            skipped: 0,
            state: 'ok',
            stopBefore: null,
            strikes: 0,
            unfinished: [
              // Plays of a show no page brings: they only wait, stored in
              // any order
              ...Array.from({ length: carried }, (_, at) => {
                const n = (at + turn) % carried;
                return waiting(`u${n}`, 99, 1, 1 + (n % 9), 3 + n);
              }),
              waiting('special', 99, 0, 1, 2.5),
              // Read again on this page, as another play
              waiting('k0', 99, 1, 7, 70),
            ],
            unresolved: 0,
            unresolvedOverflow: 0,
            written: 0,
          });
          // Read again on this page: still unfinished, or finished at last
          const again = entryOf(
            {
              daysBack: 2,
              kind: `ep${episode}` as Kind,
              unfinished: !finished,
            },
            0,
          );
          const { outcome } = await drive(
            { entries: [again], pages: [[again]] },
            new Map(),
            undefined,
          );
          const expected = [
            ...(finished ? [] : [`k0:1:${episode}@${NOW - 2 * DAY}`]),
            ...Array.from(
              { length: carried },
              (_, at) => `u${at}:1:${1 + (at % 9)}@${NOW - (3 + at) * DAY}`,
            ),
          ].slice(0, 50);
          expect(outcome.unfinished).toEqual(expected);
        },
      ),
      { numRuns: 20 },
    );
  });
});
