import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { db } from '../../../../test/db';
import { getConnection, type StoredSync, saveConnection } from './index';
import {
  checkpointSync,
  claimSync,
  failSync,
  finishSync,
  isSyncStalled,
  nextSync,
  releaseClaim,
  saveRenewedSecret,
} from './sync';

fc.configureGlobal({ numRuns: 60, seed: 20261130 });

const USER = 'user-1';
const NOW = Date.parse('2026-11-19T12:00:00Z');
const STALE_MS = 20 * 60 * 1000;
const DAY = 86_400_000;

const countArb = fc.nat({ max: 500 });
const timeArb = fc.integer({ max: NOW, min: NOW - 400 * DAY });

/** A stored run in any state, with every field the chain carries set */
const syncArb: fc.Arbitrary<StoredSync> = fc
  .record(
    {
      busy: fc.array(
        fc.record({
          key: fc.string({ maxLength: 3 }),
          runId: fc.uuid(),
          runs: fc.integer({ max: 5, min: 1 }),
        }),
        { maxLength: 2 },
      ),
      chainId: fc.uuid(),
      cursor: fc.option(
        fc.record({ page: fc.nat({ max: 9 }), token: fc.string() }),
        { nil: null },
      ),
      error: fc.constantFrom(null, 'rate-limited' as const, 'changed' as const),
      films: countArb,
      finishedAt: fc.option(timeArb, { nil: null }),
      heartbeatAt: timeArb,
      invalid: countArb,
      newest: fc.option(timeArb, { nil: null }),
      notThisShow: countArb,
      page: fc.nat({ max: 40 }),
      requestedAt: timeArb,
      runId: fc.uuid(),
      since: fc.option(timeArb, { nil: null }),
      skipped: countArb,
      state: fc.constantFrom(
        'queued' as const,
        'running' as const,
        'ok' as const,
        'failed' as const,
      ),
      stopBefore: fc.option(timeArb, { nil: null }),
      strikes: fc.nat({ max: 2 }),
      unfinished: fc.array(
        fc.record({
          episodeNumber: fc.integer({ max: 9, min: 1 }),
          key: fc.string({ maxLength: 3 }),
          row: fc.record({
            episode: fc.string({ maxLength: 4 }),
            season: fc.string({ maxLength: 4 }),
            title: fc.string({ maxLength: 4 }),
          }),
          seasonNumber: fc.integer({ max: 3, min: 1 }),
          seriesId: fc.integer({ max: 9, min: 1 }),
          watchedAt: timeArb,
        }),
        { maxLength: 2 },
      ),
      unresolved: countArb,
      unresolvedOverflow: countArb,
      written: countArb,
    },
    {
      requiredKeys: [
        'chainId',
        'error',
        'films',
        'finishedAt',
        'heartbeatAt',
        'invalid',
        'newest',
        'notThisShow',
        'page',
        'requestedAt',
        'runId',
        'skipped',
        'state',
        'stopBefore',
        'strikes',
        'unresolved',
        'unresolvedOverflow',
        'written',
      ],
    },
  )
  .map((sync): StoredSync => sync);

/** Everything ConnectionSyncRunSchema counts across a chain, and where it is */
const CARRIED = [
  'chainId',
  'cursor',
  'page',
  'newest',
  'stopBefore',
  'since',
  'films',
  'invalid',
  'skipped',
  'written',
  'unresolved',
  'unresolvedOverflow',
  'notThisShow',
] as const;
const COUNTERS = [
  'films',
  'invalid',
  'skipped',
  'written',
  'unresolved',
  'unresolvedOverflow',
  'notThisShow',
] as const;

const scopeArb = fc.option(
  fc.record({ since: fc.option(timeArb, { nil: null }) }),
  { nil: undefined },
);

describe('nextSync (property)', () => {
  it('carries the whole chain on after a run that did not finish, and starts fresh after one that did', () => {
    fc.assert(
      fc.property(
        syncArb,
        fc.option(timeArb, { nil: null }),
        scopeArb,
        (previous, through, scope) => {
          const next = nextSync(NOW, through, previous, scope);
          expect(next.state).toBe('queued');
          expect(next.heartbeatAt).toBe(NOW);
          expect(next.runId).not.toBe(previous.runId);
          expect(next.strikes).toBe(0);
          // Carried either way
          expect(next.unfinished).toEqual(previous.unfinished);
          expect(next.busy).toEqual(previous.busy);
          if (previous.state === 'ok') {
            expect(next.chainId).toBe(next.runId);
            expect(next.page).toBe(0);
            for (const counter of COUNTERS) {
              expect(next[counter]).toBe(0);
            }
          } else {
            for (const field of CARRIED) {
              expect(next[field]).toEqual(previous[field]);
            }
          }
        },
      ),
      { numRuns: 300 },
    );
  });

  it('stops a fresh chain at the chosen day, or two days before the last synced watch', () => {
    fc.assert(
      fc.property(
        fc.option(timeArb, { nil: null }),
        scopeArb,
        (through, scope) => {
          const next = nextSync(NOW, through, undefined, scope);
          expect(next.stopBefore).toBe(
            scope ? scope.since : through === null ? null : through - 2 * DAY,
          );
        },
      ),
      { numRuns: 300 },
    );
  });
});

describe('nextSync for a candidate reader (HBO Max)', () => {
  it('says the cron queued it, and carries the last sweep, the member’s shows and a resumed run’s kind', () => {
    fc.assert(
      fc.property(
        syncArb,
        fc.option(fc.boolean(), { nil: undefined }),
        fc.boolean(),
        fc.array(fc.record({ at: timeArb, id: fc.uuid() }), { maxLength: 3 }),
        (previous, full, nightly, shows) => {
          const carried = {
            ...previous,
            full,
            lastFullSweepAt: NOW - DAY,
            shows,
          };
          const next = nextSync(NOW, NOW - DAY, carried, undefined, nightly);
          expect(next.nightly).toBe(nightly || undefined);
          expect(next.lastFullSweepAt).toBe(NOW - DAY);
          expect(next.shows).toEqual(shows);
          // Decided when a run starts; a resumed one keeps its kind
          expect(next.full).toBe(previous.state === 'ok' ? undefined : full);
        },
      ),
    );
  });
});

const connectionItem = () => ({
  createdAt: NOW - 100 * DAY,
  lastSyncedAt: null,
  latestEpisodeTitle: null,
  latestTitle: null,
  latestWatchedAt: null,
  pk: `USER#${USER}`,
  profileId: 'profile',
  profileName: null,
  secret: 'sealed',
  service: 'netflix',
  sk: 'SERVICE#netflix',
  status: 'ok',
  total: null,
  userAgent: null,
  userId: USER,
  via: 'extension',
});

/** A linked connection and its run (on its own item, its id on the connection) */
const seedLinked = (sync?: StoredSync) =>
  db.seed('Connections', [
    { ...connectionItem(), ...(sync && { syncRunId: sync.runId }) },
    ...(sync
      ? [
          {
            pk: `USER#${USER}`,
            service: 'netflix',
            sk: 'SYNC#netflix',
            sync,
            userId: USER,
          },
        ]
      : []),
  ]);

const stored = async () => (await getConnection(USER, 'netflix', true))?.sync;

describe('claimSync (property)', () => {
  it('claims only with no live run, and only from exactly the run it saw', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.option(syncArb, { nil: undefined }),
        fc.constantFrom('same', 'none', 'other-run', 'other-beat'),
        async (current, sees) => {
          db.reset();
          seedLinked(current);
          const seen =
            sees === 'none' || !current
              ? undefined
              : sees === 'same'
                ? current
                : sees === 'other-run'
                  ? { ...current, runId: 'an-older-run' }
                  : { ...current, heartbeatAt: current.heartbeatAt - 1 };
          const live =
            current !== undefined &&
            (current.state === 'queued' || current.state === 'running') &&
            current.heartbeatAt >= NOW - STALE_MS;
          const sawIt =
            current === undefined
              ? seen === undefined
              : seen?.runId === current.runId &&
                seen.heartbeatAt === current.heartbeatAt;
          const claim = await claimSync(
            USER,
            'netflix',
            { sync: seen, syncedThrough: null },
            undefined,
            NOW,
          );
          expect(claim !== null).toBe(!live && sawIt);
          expect(await stored()).toEqual(claim ?? current);
        },
      ),
    );
  });

  it('isSyncStalled is true exactly when the claim may take over a queued or running run', async () => {
    await fc.assert(
      fc.asyncProperty(
        syncArb,
        fc.integer({ max: 3, min: -3 }),
        async (base, offset) => {
          // Right at the stale limit, a millisecond either way
          const current = { ...base, heartbeatAt: NOW - STALE_MS + offset };
          db.reset();
          seedLinked(current);
          const claim = await claimSync(
            USER,
            'netflix',
            { sync: current, syncedThrough: null },
            undefined,
            NOW,
          );
          const running =
            current.state === 'queued' || current.state === 'running';
          expect(claim !== null).toBe(!running || isSyncStalled(current, NOW));
          expect(isSyncStalled(current, NOW)).toBe(running && offset < 0);
        },
      ),
      { numRuns: 100 },
    );
  });
});

describe('writes on behalf of a run (property)', () => {
  type Write = (sync: StoredSync, runId: string) => Promise<boolean>;
  const WRITES: Readonly<Record<string, Write>> = {
    checkpoint: (sync, runId) =>
      checkpointSync(USER, 'netflix', { ...sync, runId }, NOW),
    fail: (sync, runId) =>
      failSync(USER, 'netflix', { ...sync, runId }, 'changed', NOW),
    finish: (sync, runId) =>
      finishSync(USER, 'netflix', { ...sync, runId }, null, undefined, NOW),
    release: (_sync, runId) => releaseClaim(USER, 'netflix', runId, undefined),
    secret: (_sync, runId) =>
      saveRenewedSecret(USER, 'netflix', runId, 'resealed'),
  };

  it('land only while the connection is there and the run holds the claim', async () => {
    await fc.assert(
      fc.asyncProperty(
        syncArb,
        fc.constantFrom(...Object.keys(WRITES)),
        fc.constantFrom('holds', 'lost', 'disconnected', 'relinked'),
        async (current, write, situation) => {
          db.reset();
          if (situation !== 'disconnected') {
            seedLinked(current);
          }
          if (situation === 'relinked') {
            // The same profile linked again mid-run: the run lost its claim
            const { pk: _, sk: __, ...link } = connectionItem();
            await saveConnection(link as Parameters<typeof saveConnection>[0]);
          }
          const runId = situation === 'lost' ? 'a-newer-run' : current.runId;
          const before = db.dump('Connections');
          const landed = await (WRITES[write] as Write)(current, runId);
          expect(landed).toBe(situation === 'holds');
          if (!landed) {
            expect(db.dump('Connections')).toEqual(before);
          }
        },
      ),
    );
  });

  it('a released claim puts the run before it back, or none', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.option(syncArb, { nil: undefined }),
        async (previous) => {
          db.reset();
          seedLinked(previous);
          const claim = await claimSync(
            USER,
            'netflix',
            { sync: previous, syncedThrough: null },
            undefined,
            NOW + STALE_MS * 2,
          );
          fc.pre(claim !== null);
          expect(
            await releaseClaim(
              USER,
              'netflix',
              (claim as StoredSync).runId,
              previous,
            ),
          ).toBe(true);
          expect(await stored()).toEqual(previous);
        },
      ),
    );
  });

  it('a finished full sweep is stamped; any other run keeps the last stamp', async () => {
    await fc.assert(
      fc.asyncProperty(
        syncArb,
        fc.option(fc.boolean(), { nil: undefined }),
        async (current, full) => {
          db.reset();
          const run = { ...current, full, lastFullSweepAt: NOW - 3 * DAY };
          seedLinked(run);
          await finishSync(USER, 'netflix', run, null, undefined, NOW);
          expect((await stored())?.lastFullSweepAt).toBe(
            full ? NOW : NOW - 3 * DAY,
          );
        },
      ),
    );
  });

  it('finishing never moves syncedThrough back, nor before the chosen day', async () => {
    await fc.assert(
      fc.asyncProperty(
        syncArb,
        fc.option(timeArb, { nil: null }),
        async (current, previousThrough) => {
          db.reset();
          seedLinked(current);
          await finishSync(
            USER,
            'netflix',
            current,
            previousThrough,
            undefined,
            NOW,
          );
          const through = (await getConnection(USER, 'netflix', true))
            ?.syncedThrough;
          const floor = [previousThrough, current.since, current.newest].filter(
            (value): value is number => value !== null && value !== undefined,
          );
          if (floor.length === 0) {
            expect(through).toBeNull();
          } else {
            for (const value of floor) {
              expect(through).toBeGreaterThanOrEqual(value);
            }
            expect(floor).toContain(through);
          }
        },
      ),
    );
  });
});

// A live pass's page says how far back the first sync read ("From {day} to today")
describe('the first sync’s How far back', () => {
  const linked = async () => getConnection(USER, 'netflix', true);

  it('is kept from the claim that asked: a day, or null for Everything', async () => {
    await fc.assert(
      fc.asyncProperty(fc.option(timeArb, { nil: null }), async (since) => {
        db.reset();
        seedLinked();
        await claimSync(
          USER,
          'netflix',
          { syncedThrough: null },
          { since },
          NOW,
        );
        expect((await linked())?.firstSince).toBe(since);
      }),
      { numRuns: 20 },
    );
  });

  it('is the day of the claim that runs, after one the queue refused', async () => {
    await fc.assert(
      fc.asyncProperty(
        timeArb,
        fc.option(timeArb, { nil: null }),
        async (first, later) => {
          db.reset();
          db.seed('Connections', [{ ...connectionItem(), firstSince: first }]);
          await claimSync(
            USER,
            'netflix',
            { syncedThrough: null },
            { since: later },
            NOW,
          );
          expect((await linked())?.firstSince).toBe(later);
        },
      ),
      { numRuns: 20 },
    );
  });

  it('is unknown where no claim asked (the nightly, or a link from before it was kept)', async () => {
    db.reset();
    seedLinked();
    await claimSync(USER, 'netflix', { syncedThrough: null }, undefined, NOW);
    expect((await linked())?.firstSince).toBeUndefined();
  });
});
