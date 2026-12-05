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
import { listItem, seedWatched, tmdbEpisode } from './library';
import { seedUser, USER_ID } from './seed';

fc.configureGlobal({ seed: 20261130 });

const NOW = Date.UTC(2026, 10, 10, 3);
/** Returning, 5 of 8 aired: a show the user finished before E5 aired */
const RETURNING = 9920;
/** Returning, 5 of 8 aired, E6 out in five days */
const RESUMING = 9921;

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
  fakeShow({
    extra: { next_episode_to_air: tmdbEpisode(1, 6, '2026-11-15') },
    id: RESUMING,
    seasons: [{ airDate: '2026-10-01', aired: 5, episodes: 8 }],
    status: 'Returning Series',
  });
});

describe('Waiting for (lists-1)', () => {
  it('moves a running Finished show to Up to date and adds it to Resuming soon only while it is still there as read', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(Date.UTC(2026, 9, 30), Date.UTC(2026, 10, 9)),
        fc.boolean(),
        fc.boolean(),
        async (lastWatch, unmarkMeanwhile, isFullCheck) => {
          db.reset();
          vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
          seedUser();
          seedWatched(
            USER_ID,
            RESUMING,
            Array.from({ length: 5 }, (_, i) => [1, i + 1] as const),
            new Date(lastWatch).toISOString(),
          );
          db.seed('Lists', [
            {
              ...listItem(USER_ID, 'WATCHED', RESUMING, lastWatch + 5000),
              status: 'Returning Series',
            },
          ]);
          // An unmark's stream sync takes the show out of its list between
          // the job's read and its write
          const send = db.send.bind(db);
          const spy = vi
            .spyOn(db, 'send')
            .mockImplementation(async (command) => {
              if (
                unmarkMeanwhile &&
                command.constructor.name === 'TransactWriteItemsCommand' &&
                JSON.stringify(command.input).includes('RESUMING_SOON')
              ) {
                for (const list of ['WATCHED', 'UP_TO_DATE']) {
                  db.table('Lists').delete({
                    pk: `USER#${USER_ID}`,
                    sk: `LIST#${list}#ITEM#${RESUMING}`,
                  });
                }
                db.table('Watched').delete({
                  pk: `USER#${USER_ID}`,
                  sk: `SERIES#${RESUMING}#S001#E005`,
                });
              }
              return send(command);
            });
          try {
            // The first night moves it to Up to date, the next adds it to
            // Resuming soon
            for (const _night of [1, 2]) {
              await validateUserLists({
                budget: { refund: () => undefined, take: () => true },
                isFullCheck,
                userId: USER_ID,
              });
            }
          } finally {
            spy.mockRestore();
            vi.useRealTimers();
          }
          const sks = sksOf(RESUMING);
          const resumingSoon = sks.includes(
            `LIST#RESUMING_SOON#ITEM#${RESUMING}`,
          );
          expect(resumingSoon).toBe(!unmarkMeanwhile);
          // The renewal moved it out of Finished; Waiting for stays beside it
          if (resumingSoon) {
            expect(sks).toContain(`LIST#UP_TO_DATE#ITEM#${RESUMING}`);
            expect(sks).not.toContain(`LIST#WATCHED#ITEM#${RESUMING}`);
          }
        },
      ),
      { numRuns: 16 },
    );
  });
});

describe('the nightly job (lists-4, lists-7)', () => {
  it('reopens a Finished show when an episode aired after its last dated regular watch, whatever a special, an undated mark or the Finished date say, and never plans it again once moved', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ max: 4, min: 1 }),
        fc.boolean(),
        fc.boolean(),
        fc.constantFrom('none', 'special', 'undated'),
        fc.boolean(),
        async (watched, staleRead, prefsLately, lateMark, finishedLate) => {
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
          // A special or an "I don't remember" mark made after E5 aired
          if (lateMark !== 'none') {
            db.seed('Watched', [
              {
                ...(lateMark === 'undated' && { dateUnknown: true }),
                episodeNumber: 1,
                gsi1pk: `USER#${USER_ID}#SERIES#${RETURNING}`,
                gsi1sk: lateMark === 'special' ? 'S000#E001' : 'S001#E001',
                pk: `USER#${USER_ID}`,
                seasonNumber: lateMark === 'special' ? 0 : 1,
                seriesId: RETURNING,
                sk: `SERIES#${RETURNING}#${lateMark === 'special' ? 'S000' : 'S001'}#E001`,
                userId: USER_ID,
                watchedAt: NOW - 60 * 60 * 1000,
              },
            ]);
          }
          // Its Finished item may carry a date after E5 aired too
          const finishedAt = finishedLate
            ? NOW - 2 * 60 * 60 * 1000
            : lastWatch + 60_000;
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
            // How many of the last season aired: all (Ended), or part of it
            // (Returning), so aired and listed episodes differ
            lastAired: fc.integer({ max: seasons.at(-1)!, min: 0 }),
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
        async ({ lastAired, seasons, watched }) => {
          db.reset();
          resetBreakers();
          resetDedupe();
          seedUser();
          nextId += 1;
          const id = nextId;
          const ended = lastAired === seasons.at(-1);
          const last = seasons.length - 1;
          fakeShow({
            id,
            seasons: seasons.map((episodes, index) => ({
              // A season none of has aired yet starts in the future
              airDate:
                index === last && lastAired === 0 ? '2030-01-01' : '2020-01-01',
              episodes,
              ...(index === last && { aired: lastAired }),
            })),
            status: ended ? 'Ended' : 'Returning Series',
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

          const isAired = ([s, e]: readonly [number, number]) =>
            s <= last || e <= lastAired;
          const aired = seasons
            .flatMap((count, s) =>
              Array.from({ length: count }, (_, e) => [s + 1, e + 1] as const),
            )
            .filter(isAired);
          const done = aired.every(([s, e]) =>
            watched.some(([ws, we]) => ws === s && we === e),
          );
          // Caught up: Finished once the facts say it is over, else Up to date
          const caughtUp = ended ? 'WATCHED' : 'UP_TO_DATE';
          const expected =
            watched.length === 0 || aired.length === 0
              ? []
              : [`LIST#${done ? caughtUp : 'IN_PROGRESS'}#ITEM#${id}`];
          expect(sksOf(id)).toEqual(expected);
        },
      ),
      { numRuns: 25 },
    );
  });
});
