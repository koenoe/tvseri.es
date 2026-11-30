import fc from 'fast-check';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The years list (History's months, Jump to) is cached until a mark clears
 * it. Under any interleaving of years reads and marks, what stays in the
 * Cache table is either nothing or what a read made now would build: a read
 * that started before a mark never stores the years it read.
 */

type Watch = Readonly<{
  episodeNumber: number;
  runtime: number;
  seasonNumber: number;
  watchedAt: number;
}>;

const world = vi.hoisted(() => ({
  /** Reads held after they read the rollups, by read number */
  gates: new Map<number, Readonly<{ release: () => void }>>(),
  /** Marks made so far: mark i watched show i in month i of 2026 */
  marks: 0,
  reached: undefined as (() => void) | undefined,
  /** The read starting now (undefined: not held) */
  starting: undefined as number | undefined,
}));

vi.mock('@/lib/db/user', () => ({ findUser: async () => ({ country: 'GB' }) }));
vi.mock('@/lib/stats/data', () => ({ getAllTimeWatchedItems: async () => [] }));
vi.mock('@/lib/rollups', () => ({
  readAllRollups: async () => {
    // What this read sees: the marks made before it read
    const rollups = new Map<number, ReadonlyArray<Watch>>(
      Array.from({ length: world.marks }, (_, index) => [
        index + 1,
        [
          {
            episodeNumber: 1,
            runtime: 30,
            seasonNumber: 1,
            watchedAt: Date.UTC(2026, index, 2),
          },
        ],
      ]),
    );
    const read = world.starting;
    if (read !== undefined) {
      await new Promise<void>((release) => {
        world.gates.set(read, { release });
        world.reached?.();
      });
    }
    return rollups;
  },
}));

import { getCacheItem } from '@/lib/db/cache';
import { getAllTimeStats } from '@/lib/stats/allTime';
import { invalidateAllTimeStats } from '@/lib/stats/cache';
import { buildStatsCacheKey } from '@/lib/stats/keys';

import { db } from './db';

fc.configureGlobal({ numRuns: 150, seed: 20261130 });

const KEY = buildStatsCacheKey('u1', 0, 'all-time');
const ZONE = 'Europe/London';

type Event =
  | Readonly<{ kind: 'start' | 'finish'; read: number }>
  | Readonly<{ kind: 'mark' }>;

/**
 * Up to three reads (each starts before it finishes) and up to three marks,
 * in any order
 */
const schedule: fc.Arbitrary<ReadonlyArray<Event>> = fc
  .tuple(fc.integer({ max: 3, min: 1 }), fc.integer({ max: 3, min: 1 }))
  .chain(([reads, marks]) => {
    const events: Event[] = [
      ...Array.from({ length: reads }, (_, read) => [
        { kind: 'start' as const, read },
        { kind: 'finish' as const, read },
      ]).flat(),
      ...Array.from({ length: marks }, () => ({ kind: 'mark' as const })),
    ];
    return fc
      .array(fc.double({ max: 1, min: 0, noNaN: true }), {
        maxLength: events.length,
        minLength: events.length,
      })
      .map((order) => {
        const sorted = events
          .map((event, index) => ({ event, key: order[index] ?? 0 }))
          .sort((a, b) => a.key - b.key)
          .map(({ event }) => event);
        // A read's finish comes after its start: swap them back if not
        return sorted.map((event) => {
          if (event.kind === 'mark') {
            return event;
          }
          const start = sorted.findIndex(
            (other) => other.kind === 'start' && other.read === event.read,
          );
          const finish = sorted.findIndex(
            (other) => other.kind === 'finish' && other.read === event.read,
          );
          return start < finish
            ? event
            : {
                kind: event.kind === 'start' ? 'finish' : 'start',
                read: event.read,
              };
        });
      });
  });

beforeEach(() => {
  vi.useFakeTimers({ now: Date.UTC(2026, 10, 14), toFake: ['Date'] });
});

describe('the years list under reads and marks', () => {
  it('never keeps the years a read saw before a later mark', async () => {
    await fc.assert(
      fc.asyncProperty(schedule, async (events) => {
        db.reset();
        world.marks = 0;
        world.gates.clear();
        const reads = new Map<number, Promise<unknown>>();
        const tick = () => vi.setSystemTime(Date.now() + 1);

        for (const event of events) {
          tick();
          if (event.kind === 'mark') {
            world.marks++;
            await invalidateAllTimeStats(['u1']);
          } else if (event.kind === 'start') {
            const reached = new Promise<void>((resolve) => {
              world.reached = resolve;
            });
            world.starting = event.read;
            const read = getAllTimeStats('u1', ZONE);
            reads.set(event.read, read);
            // Held at its gate, or answered from the cache already
            await Promise.race([reached, read]);
            world.starting = undefined;
          } else {
            world.gates.get(event.read)?.release();
            await reads.get(event.read);
          }
        }

        const stored = await getCacheItem(KEY);
        // ...and keeps something once a read started after the last mark:
        // that read stores what it built, or found it stored already
        const lastMark = events.map((event) => event.kind).lastIndexOf('mark');
        const readAfterLastMark = events.some(
          (event, index) => event.kind === 'start' && index > lastMark,
        );
        expect(stored != null).toBe(readAfterLastMark);
        tick();
        await invalidateAllTimeStats(['u1']);
        tick();
        const fresh = await getAllTimeStats('u1', ZONE);
        if (stored != null) {
          expect(stored).toEqual(fresh);
        }
      }),
    );
  });
});
