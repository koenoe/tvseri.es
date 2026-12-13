import fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  unstable_isUnrecognizedActionError: (error: unknown) =>
    error instanceof Error && error.name === 'UnrecognizedActionError',
}));

import { settled } from '@/lib/actions/settled';

import { createChains, type Result, type Send, sequence } from './chain';

fc.configureGlobal({ numRuns: 200, seed: 20261130 });

/** How a send ends: answered (ok or not), rejected later, or thrown at once */
type Outcome = 'ok' | 'failed' | 'rejects' | 'throws';

const outcome = fc.constantFrom<Outcome>('ok', 'failed', 'rejects', 'throws');

/** A few microtask turns, so sends of different shows really overlap */
const turns = async (count: number) => {
  for (let index = 0; index < count; index += 1) {
    await Promise.resolve();
  }
};

describe('createChains (marking-9)', () => {
  it("runs one show's sends one at a time in enqueue order, whatever each one does", async () => {
    const send = fc.record({
      delay: fc.integer({ max: 4, min: 0 }),
      outcome,
      seriesId: fc.constantFrom(1, 2, 3),
    });
    await fc.assert(
      fc.asyncProperty(
        fc.array(send, { maxLength: 12, minLength: 1 }),
        async (sends) => {
          const enqueue = createChains();
          const log: string[] = [];
          const active = new Map<number, number>();
          const results = sends.map((each, index) =>
            enqueue(each.seriesId, (): Promise<Result> => {
              log.push(`start ${index}`);
              const running = (active.get(each.seriesId) ?? 0) + 1;
              active.set(each.seriesId, running);
              expect(running).toBe(1);
              const end = () => {
                active.set(each.seriesId, running - 1);
                log.push(`end ${index}`);
              };
              if (each.outcome === 'throws') {
                end();
                throw new Error('thrown before any await');
              }
              return turns(each.delay).then(() => {
                end();
                if (each.outcome === 'rejects') {
                  throw new Error('rejected');
                }
                return each.outcome === 'ok'
                  ? { data: index, ok: true }
                  : { error: 'failed', ok: false };
              });
            }),
          );
          const answers = await Promise.all(results);

          // every send ran, and each one answered (a throw is a failed result)
          answers.forEach((answer, index) => {
            expect(answer.ok).toBe(sends[index]!.outcome === 'ok');
          });
          // per show: start i, end i, start j, end j… in enqueue order
          for (const seriesId of [1, 2, 3]) {
            const own = sends.flatMap((each, index) =>
              each.seriesId === seriesId ? [index] : [],
            );
            const events = log.filter((line) =>
              own.includes(Number(line.split(' ')[1])),
            );
            expect(events).toEqual(
              own.flatMap((index) => [`start ${index}`, `end ${index}`]),
            );
          }
        },
      ),
    );
  });

  it('calls a send in the tick it is enqueued when its show is idle', () => {
    const enqueue = createChains();
    const send = vi.fn(() =>
      Promise.resolve({ data: null, ok: true as const }),
    );
    void enqueue(1, send);
    // the chain starts from a resolved promise: one microtask, never a timer
    expect(send).not.toHaveBeenCalled();
    return Promise.resolve().then(() => expect(send).toHaveBeenCalledOnce());
  });
});

describe('settled (marking-10)', () => {
  it('turns a throw, sync or async, into a failed result and an unknown action into outdated', async () => {
    const unknownAction = Object.assign(new Error('gone'), {
      name: 'UnrecognizedActionError',
    });
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom('sync', 'async'),
        fc.boolean(),
        async (how, outdated) => {
          const error = outdated ? unknownAction : new Error('boom');
          const result = await settled((): Promise<Result> => {
            if (how === 'sync') {
              throw error;
            }
            return Promise.reject(error);
          });
          expect(result).toEqual({
            error: outdated ? 'outdated' : 'failed',
            ok: false,
          });
        },
      ),
    );
  });
});

const ref = fc.record({
  episodeNumber: fc.integer({ max: 30, min: 1 }),
  seasonNumber: fc.integer({ max: 5, min: 0 }),
});
const code = ref.map(
  (each) =>
    `S${String(each.seasonNumber).padStart(2, '0')}E${String(each.episodeNumber).padStart(2, '0')}`,
);
const watchedItem = fc.record({
  episodeNumber: fc.integer({ max: 30, min: 1 }),
  runtime: fc.integer({ max: 90, min: 0 }),
  seasonNumber: fc.integer({ max: 5, min: 0 }),
  watchedAt: fc.integer({ max: 2_000_000_000_000, min: 946_684_800_000 }),
});
const lists = fc.record({
  /** skips the API refused (an episode TMDB doesn't list) */
  refused: fc.array(code, { maxLength: 2 }),
  skipped: fc.array(code, { maxLength: 3 }),
  unmarked: fc.array(ref, { maxLength: 3 }),
  unskipped: fc.array(code, { maxLength: 3 }),
  watched: fc.array(watchedItem, { maxLength: 3 }),
});
const at = fc.option(fc.integer({ max: 2_000_000_000_000, min: 1 }), {
  nil: undefined,
});

/**
 * One call of a multi-request write: what it saved, and how it ended. A
 * call that throws (a network drop, a deployment since the tab loaded)
 * saved nothing and says nothing.
 */
const call = fc.record({
  at,
  end: fc.constantFrom('ok', 'ok', 'failed', 'throws', 'outdated'),
  saved: lists,
});

describe('sequence (marking-6, marking-8)', () => {
  it('stops at the first failure and passes on everything saved, with the latest server time', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(call, { maxLength: 5, minLength: 1 }),
        async (calls) => {
          const sent: number[] = [];
          const sends: Send[] = calls.map((each, index) => () => {
            sent.push(index);
            const stamp = each.at === undefined ? {} : { at: each.at };
            if (each.end === 'throws') {
              return Promise.reject(new Error('Failed to fetch'));
            }
            if (each.end === 'outdated') {
              throw Object.assign(new Error('gone'), {
                name: 'UnrecognizedActionError',
              });
            }
            return Promise.resolve(
              each.end === 'failed'
                ? { error: 'failed', ok: false, partial: each.saved, ...stamp }
                : { data: each.saved, ok: true, ...stamp },
            );
          });
          const result = await sequence(sends);

          const failedAt = calls.findIndex((each) => each.end !== 'ok');
          const ran = failedAt === -1 ? calls : calls.slice(0, failedAt + 1);
          expect(sent).toEqual(ran.map((_, index) => index));
          // a call that threw saved nothing and gave no time
          const answered = ran.filter(
            (each) => each.end === 'ok' || each.end === 'failed',
          );
          const times = answered.flatMap((each) =>
            each.at === undefined ? [] : [each.at],
          );
          expect(result.at).toBe(
            times.length > 0 ? Math.max(...times) : undefined,
          );
          const saved = {
            skipped: answered.flatMap((each) => each.saved.skipped),
            unmarked: answered.flatMap((each) => each.saved.unmarked),
            unskipped: answered.flatMap((each) => each.saved.unskipped),
            watched: answered.flatMap((each) => each.saved.watched),
          };
          if (failedAt === -1) {
            expect(result).toMatchObject({
              data: {
                refused: answered.flatMap((each) => each.saved.refused),
                unmarked: saved.unmarked,
                watched: saved.watched,
              },
              ok: true,
            });
          } else {
            expect(result).toMatchObject({
              error:
                calls[failedAt]!.end === 'outdated' ? 'outdated' : 'failed',
              ok: false,
              partial: saved,
            });
          }
        },
      ),
    );
  });
});
