import fc from 'fast-check';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { StoredSync } from '@/lib/db/connections';
import { nextSync } from '@/lib/db/connections/sync';

import { candidatesOf, decideSweep, planOf, rememberShows } from './candidates';

const DAY = 86_400_000;
const NOW = Date.parse('2026-12-01T04:00:00Z');

type Title = Readonly<{ id: string; show?: string }>;

const listed = (titles: ReadonlyArray<Title>, seen = 0) =>
  titles.map((entry) => ({ entry, seen }));
const NIGHTLY = {
  full: false,
  newSince: NOW - 3 * DAY,
  shows: ['a'],
  titles: [],
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('candidatesOf', () => {
  // A changed listing must cost money, never plays: and say so
  it('asks about every title, loudly, when the catalogue names no show', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const titles = listed([{ id: '1' }, { id: '2' }]);
    expect(
      candidatesOf(titles, ({ show }) => show, NIGHTLY, new Set(), 'TEST'),
    ).toHaveLength(2);
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining('[TEST] the catalogue names no show'),
    );
  });

  it('asks about the plan’s shows, the rail’s and new titles only', () => {
    const titles = [
      ...listed([
        { id: 'a1', show: 'a' },
        { id: 'b1', show: 'b' },
        { id: 'c1', show: 'c' },
      ]),
      ...listed([{ id: 'new' }], NOW - DAY),
    ];
    expect(
      candidatesOf(titles, ({ show }) => show, NIGHTLY, new Set(['b']), 'TEST')
        .map(({ id }) => id)
        .sort(),
    ).toEqual(['a1', 'b1', 'new']);
  });
});

describe('the shows a sync remembers', () => {
  it('keeps each show’s latest play, and lets one unplayed for 90 days go', () => {
    expect(
      rememberShows(
        [
          { at: NOW - 100 * DAY, id: 'old' },
          { at: NOW - 5 * DAY, id: 'a' },
        ],
        [
          { at: NOW - DAY, id: 'a' },
          { at: NOW - 2 * DAY, id: 'b' },
        ],
        NOW,
      ),
    ).toEqual([
      { at: NOW - DAY, id: 'a' },
      { at: NOW - 2 * DAY, id: 'b' },
    ]);
  });

  it('plans the remembered shows played lately, and new titles from before the last sync', () => {
    expect(
      planOf(
        {
          full: false,
          shows: [
            { at: NOW - 91 * DAY, id: 'old' },
            { at: NOW - DAY, id: 'a' },
          ],
        },
        NOW - DAY,
        NOW,
      ),
    ).toEqual({
      full: false,
      newSince: NOW - 3 * DAY,
      shows: ['a'],
      titles: [],
    });
  });
});

describe('decideSweep: a candidate reader’s full sweeps', () => {
  const MINUTE = 60_000;
  /** The nightly cron's hour */
  const NIGHT = Date.parse('2026-12-01T04:00:00Z');

  /** A run as the claim makes it and the run decides it */
  const run = (
    now: number,
    syncedThrough: number | null,
    previous: StoredSync | undefined,
    nightly: boolean,
    userId: string,
    scope?: Readonly<{ since: number | null }>,
  ) =>
    decideSweep(
      nextSync(now, syncedThrough, previous, scope, nightly),
      { syncedThrough, userId },
      now,
    );

  /**
   * `count` nights of nightly runs that each finish 20 minutes in, a full
   * one stamping its sweep as finishSync does; which nights were full
   */
  const nights = (userId: string, count: number, skip = new Set<number>()) => {
    let previous: StoredSync | undefined;
    const full: number[] = [];
    for (let night = 0; night < count; night++) {
      const now = NIGHT + night * DAY;
      const next = run(now, now - DAY, previous, true, userId);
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

  // Every member on one night would be the old cost, once a week
  it('spreads members’ weekly nights over the week', () => {
    const days = new Map<number | null, number>();
    for (let n = 0; n < 700; n++) {
      const [, first] = nights(`user-${n}`, 9);
      const day = first === undefined ? null : first % 7;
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
    expect(nights(userId, missed + 3, new Set([missed]))).toContain(missed + 1);
  });

  it('reads everything on a run the member asked for, the first, and one with no sweep on record', () => {
    const done = {
      ...nextSync(NIGHT - DAY, null, undefined, undefined),
      lastFullSweepAt: NIGHT - MINUTE,
      state: 'ok' as const,
    };
    expect(run(NIGHT, NIGHT - DAY, done, false, 'user-1').full).toBe(true);
    expect(run(NIGHT, null, done, true, 'user-1').full).toBe(true);
    expect(
      run(NIGHT, NIGHT - DAY, done, true, 'user-1', { since: null }).full,
    ).toBe(true);
    const unstamped = { ...done, lastFullSweepAt: undefined };
    expect(run(NIGHT, NIGHT - DAY, unstamped, true, 'user-1').full).toBe(true);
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
    const full = run(weekly, weekly - DAY, done, true, userId);
    expect(full.full).toBe(true);
    expect(full.stopBefore).toBe(lastSweep - 2 * DAY);
    const swept = { ...done, lastFullSweepAt: weekly + 20 * MINUTE };
    const nightly = run(weekly + DAY, weekly, swept, true, userId);
    expect(nightly.full).toBe(false);
    expect(nightly.stopBefore).toBe(weekly - 2 * DAY);
  });

  it('leaves a run already decided as it is', () => {
    const resumed = {
      ...nextSync(NIGHT, NIGHT - DAY, undefined, undefined, true),
      full: false,
      page: 3,
    };
    expect(
      decideSweep(resumed, { syncedThrough: NIGHT - DAY, userId: 'u' }, NIGHT),
    ).toBe(resumed);
  });
});
