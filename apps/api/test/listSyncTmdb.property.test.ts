import { marshall } from '@aws-sdk/util-dynamodb';
import fc from 'fast-check';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { resyncShow, validateUserLists } from '@/lib/listSync';
import type { ChangeBudget } from '@/lib/listSync/budget';
import { getSeriesFacts } from '@/lib/seriesFacts';
import { resetBreakers } from '@/lib/upstream/breaker';
import { resetDedupe } from '@/utils/dedupe';
import { db } from './db';
import { onTmdb } from './fakeHttp';
import { fakeShow } from './fixtures/tmdb';
import { listItem, seedWatched } from './library';
import { seedUser, USER_ID } from './seed';

fc.configureGlobal({ seed: 20261130 });

const NOW = Date.UTC(2026, 10, 10, 3);
/** Returning, 5 of 8 aired: a show the user finished before E5 aired */
const RETURNING = 9920;

const sksOf = (id: number) =>
  db
    .dump('Lists')
    .filter((item) => String(item.sk).endsWith(`ITEM#${id}`))
    .map((item) => String(item.sk))
    .sort();

beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  fakeShow({
    id: RETURNING,
    seasons: [{ airDate: '2026-10-01', aired: 5, episodes: 8 }],
    status: 'Returning Series',
  });
});

describe('the nightly job (lists-7)', () => {
  it('never plans again a show the finished check just moved, though the list read still shows it Finished', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ max: 4, min: 1 }),
        fc.boolean(),
        fc.boolean(),
        async (watched, staleRead, prefsLately) => {
          db.reset();
          vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
          seedUser();
          const lastWatch = Date.UTC(2026, 9, 2);
          seedWatched(
            USER_ID,
            RETURNING,
            Array.from({ length: watched }, (_, i) => [1, i + 1] as const),
            new Date(lastWatch).toISOString(),
          );
          const finishedAt = lastWatch + 60_000;
          db.seed('Lists', [
            {
              ...listItem(USER_ID, 'WATCHED', RETURNING, finishedAt),
              status: 'Returning Series',
            },
          ]);
          if (prefsLately) {
            db.seed('Lists', [
              {
                pk: `USER#${USER_ID}`,
                seriesId: RETURNING,
                sk: `PREF#SERIES#${RETURNING}`,
                skipped: [],
                updatedAt: NOW - 1000,
              },
            ]);
          }
          // The placements read is eventually consistent: it may still
          // hold the Finished item the check just moved out
          const send = db.send.bind(db);
          const spy = vi
            .spyOn(db, 'send')
            .mockImplementation(async (command) => {
              const result = (await send(command)) as { Items?: unknown[] };
              const input = command.input as { ProjectionExpression?: string };
              if (
                staleRead &&
                command.constructor.name === 'QueryCommand' &&
                input.ProjectionExpression === '#sk, #createdAt'
              ) {
                return {
                  ...result,
                  Items: [
                    ...(result.Items ?? []),
                    marshall({
                      createdAt: finishedAt,
                      sk: `LIST#WATCHED#ITEM#${RETURNING}`,
                    }),
                  ],
                };
              }
              return result;
            });
          const claims = { refunds: 0, takes: 0 };
          const budget: ChangeBudget = {
            refund: () => {
              claims.refunds += 1;
            },
            take: () => {
              claims.takes += 1;
              return true;
            },
          };
          try {
            await validateUserLists({
              budget,
              isFullCheck: false,
              userId: USER_ID,
            });
          } finally {
            spy.mockRestore();
            vi.useRealTimers();
          }
          // Back to In progress, placed now (a new episode), one claim
          expect(sksOf(RETURNING)).toEqual([
            `LIST#IN_PROGRESS#ITEM#${RETURNING}`,
          ]);
          expect(
            db
              .dump('Lists')
              .find((item) => item.sk === `LIST#IN_PROGRESS#ITEM#${RETURNING}`)
              ?.createdAt,
          ).toBe(NOW);
          expect(claims).toEqual({ refunds: 0, takes: 1 });
        },
      ),
      { numRuns: 20 },
    );
  });
});

describe('the stream places a show while TMDB is down (lists-11)', () => {
  let nextId = 9930;
  it('places it from its stored facts by the same aired rule', async () => {
    const shape = fc.array(fc.integer({ max: 4, min: 1 }), {
      maxLength: 2,
      minLength: 1,
    });
    await fc.assert(
      fc.asyncProperty(
        shape.chain((seasons) =>
          fc.record({
            seasons: fc.constant(seasons),
            watched: fc.subarray(
              seasons.flatMap((count, s) =>
                Array.from(
                  { length: count },
                  (_, e) => [s + 1, e + 1] as const,
                ),
              ),
            ),
          }),
        ),
        async ({ seasons, watched }) => {
          db.reset();
          resetBreakers();
          resetDedupe();
          seedUser();
          nextId += 1;
          const id = nextId;
          fakeShow({
            id,
            seasons: seasons.map((episodes) => ({
              airDate: '2020-01-01',
              episodes,
            })),
            status: 'Ended',
          });
          await getSeriesFacts([id]);
          onTmdb(`/tv/${id}`, {}, { status: 500 });
          seedWatched(USER_ID, id, watched);

          // TMDB's retry waits on a timer: let it pass at once
          vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
          try {
            const placed = resyncShow({ seriesId: id, userId: USER_ID });
            await vi.advanceTimersByTimeAsync(10_000);
            await placed;
          } finally {
            vi.useRealTimers();
          }

          const total = seasons.reduce((sum, count) => sum + count, 0);
          const expected =
            watched.length === 0
              ? []
              : [
                  `LIST#${watched.length === total ? 'WATCHED' : 'IN_PROGRESS'}#ITEM#${id}`,
                ];
          expect(sksOf(id)).toEqual(expected);
        },
      ),
      { numRuns: 25 },
    );
  });
});
