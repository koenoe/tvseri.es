import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { db } from '../../../../test/db';
import { getConnection, type StoredSync } from './index';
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

describe('nextSync for a catalogue sweep (HBO Max, Disney+)', () => {
  const MINUTE = 60_000;
  /** The nightly cron's hour */
  const NIGHT = Date.parse('2026-12-01T04:00:00Z');

  /**
   * `count` nights of nightly runs that each finish 20 minutes in, a full
   * one stamping its sweep as finishSync does; which nights were full
   */
  const nights = (userId: string, count: number, skip = new Set<number>()) => {
    let previous: StoredSync | undefined;
    const full: number[] = [];
    for (let night = 0; night < count; night++) {
      const now = NIGHT + night * DAY;
      const next = nextSync(now, now - DAY, previous, undefined, {
        nightly: true,
        userId,
      });
      if (skip.has(night)) {
        // The night's run failed: nothing finished
        previous = { ...next, state: 'failed' };
        continue;
      }
      if (next.full) {
        full.push(night);
      }
      previous = {
        ...next,
        state: 'ok',
        ...(next.full && { lastFullSweepAt: now + 20 * MINUTE }),
      };
    }
    return full;
  };

  it('sweeps everything on the first night, then once a week on the member’s own night', () => {
    fc.assert(
      fc.property(fc.uuid(), (userId) => {
        const full = nights(userId, 29);
        expect(full[0]).toBe(0);
        const weekly = full.slice(1);
        expect(weekly).toHaveLength(4);
        expect(weekly[0]).toBeLessThanOrEqual(7);
        for (let at = 1; at < weekly.length; at++) {
          expect((weekly[at] as number) - (weekly[at - 1] as number)).toBe(7);
        }
      }),
      { numRuns: 100 },
    );
  });

  // Every member on one night would be today's cost, once a week
  it('spreads members’ weekly nights over the week', () => {
    const weekday = (userId: string) => {
      const [, first] = nights(userId, 9);
      return first === undefined ? null : first % 7;
    };
    const days = new Map<number | null, number>();
    for (let n = 0; n < 700; n++) {
      const day = weekday(`user-${n}`);
      days.set(day, (days.get(day) ?? 0) + 1);
    }
    expect(days.has(null)).toBe(false);
    expect(days.size).toBe(7);
    for (const count of days.values()) {
      expect(count).toBeGreaterThan(60);
    }
  });

  it('catches up the night after a missed weekly sweep', () => {
    const userId = 'user-catch-up';
    const [, first] = nights(userId, 9);
    const missed = (first as number) + 7;
    const full = nights(userId, missed + 3, new Set([missed]));
    expect(full).toContain(missed + 1);
  });

  it('reads everything on a run the member asked for, the first, and one with no sweep on record', () => {
    fc.assert(
      fc.property(fc.uuid(), syncArb, (userId, previous) => {
        const done = {
          ...previous,
          lastFullSweepAt: NIGHT - MINUTE,
          state: 'ok' as const,
        };
        const sweep = { nightly: true, userId };
        expect(
          nextSync(NIGHT, NIGHT - DAY, done, undefined, {
            ...sweep,
            nightly: false,
          }).full,
        ).toBe(true);
        expect(nextSync(NIGHT, null, done, undefined, sweep).full).toBe(true);
        expect(
          nextSync(NIGHT, NIGHT - DAY, done, { since: null }, sweep).full,
        ).toBe(true);
        const unstamped = { ...done, lastFullSweepAt: undefined };
        expect(
          nextSync(NIGHT, NIGHT - DAY, unstamped, undefined, sweep).full,
        ).toBe(true);
      }),
    );
  });

  // A show binged and missed a week ago is older than the nights since let
  // the sync read back
  it('reads a full sweep back to the last one, a candidate night to the last synced watch', () => {
    const userId = 'user-reads-back';
    const [, first] = nights(userId, 9);
    const weekly = NIGHT + ((first as number) + 7) * DAY;
    const lastSweep = weekly - 7 * DAY + 20 * MINUTE;
    const done: StoredSync = {
      ...nextSync(weekly - DAY, null, undefined, undefined),
      lastFullSweepAt: lastSweep,
      state: 'ok',
    };
    const sweep = { nightly: true, userId };
    const full = nextSync(weekly, weekly - DAY, done, undefined, sweep);
    expect(full.full).toBe(true);
    expect(full.stopBefore).toBe(lastSweep - 2 * DAY);
    const swept = { ...done, lastFullSweepAt: weekly + 20 * MINUTE };
    const nightly = nextSync(weekly + DAY, weekly, swept, undefined, sweep);
    expect(nightly.full).toBe(false);
    expect(nightly.stopBefore).toBe(weekly - 2 * DAY);
  });

  it('carries the last sweep and the member’s shows, and a resumed run keeps its kind', () => {
    fc.assert(
      fc.property(
        syncArb,
        fc.boolean(),
        fc.array(fc.record({ at: timeArb, id: fc.uuid() }), { maxLength: 3 }),
        (previous, full, shows) => {
          const carried = {
            ...previous,
            full,
            lastFullSweepAt: NIGHT - MINUTE,
            shows,
          };
          const next = nextSync(NIGHT, NIGHT - DAY, carried, undefined, {
            nightly: true,
            userId: 'user-1',
          });
          expect(next.lastFullSweepAt).toBe(NIGHT - MINUTE);
          expect(next.shows).toEqual(shows);
          if (previous.state !== 'ok') {
            expect(next.full).toBe(full);
          }
        },
      ),
    );
  });

  it('leaves a service with a list of plays as it was', () => {
    fc.assert(
      fc.property(syncArb, (previous) => {
        expect(
          nextSync(NIGHT, NIGHT - DAY, previous, undefined).full,
        ).toBeUndefined();
      }),
    );
  });
});

const connectionItem = (sync?: StoredSync) => ({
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
  ...(sync && { sync }),
});

const stored = async () => (await getConnection(USER, 'netflix', true))?.sync;

describe('claimSync (property)', () => {
  it('claims only with no live run, and only from exactly the run it saw', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.option(syncArb, { nil: undefined }),
        fc.constantFrom('same', 'none', 'other-run', 'other-beat'),
        async (current, sees) => {
          db.reset();
          db.seed('Connections', [connectionItem(current)]);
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
          db.seed('Connections', [connectionItem(current)]);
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
        fc.constantFrom('holds', 'lost', 'disconnected'),
        async (current, write, situation) => {
          db.reset();
          if (situation !== 'disconnected') {
            db.seed('Connections', [connectionItem(current)]);
          }
          const runId = situation === 'holds' ? current.runId : 'a-newer-run';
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
          db.seed('Connections', [connectionItem(previous)]);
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
          db.seed('Connections', [connectionItem(run)]);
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
          db.seed('Connections', [connectionItem(current)]);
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
