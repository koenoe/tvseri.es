import fc from 'fast-check';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { resyncShow, validateUserLists } from '@/lib/listSync';
import type { ChangeBudget } from '@/lib/listSync/budget';
import { db } from './db';
import { fakeShow } from './fixtures/tmdb';
import { episodes, listItem, seedWatched } from './library';
import { seedUser, USER_ID } from './seed';

fc.configureGlobal({ seed: 20261130 });

const NOW = Date.UTC(2026, 10, 10, 3);
const HOUR = 60 * 60 * 1000;
const EPISODES = 4;
/** Shows of one season of four, all aired; the API keeps TMDB shows in a module cache, so each id keeps one definition */
const SHOWS = [9901, 9902, 9903, 9904, 9905];
/** A show TMDB lists nothing aired for (its premiere is still to come) */
const UNAIRED = 9910;

type Placed = 'none' | 'in_progress' | 'watched' | 'both';

const listsOf = (id: number) => {
  const sks = new Set(
    db
      .dump('Lists')
      .filter((item) => item.pk === `USER#${USER_ID}`)
      .map((item) => String(item.sk)),
  );
  return {
    inProgress: sks.has(`LIST#IN_PROGRESS#ITEM#${id}`),
    parked: sks.has(`PARKED#WATCHLIST#${id}`),
    watched: sks.has(`LIST#WATCHED#ITEM#${id}`),
    watchlist: sks.has(`LIST#WATCHLIST#ITEM#${id}`),
  };
};

const itemOf = (list: string, id: number) =>
  db.dump('Lists').find((item) => item.sk === `LIST#${list}#ITEM#${id}`);

const seedPlaced = (id: number, placed: Placed, createdAt: number) => {
  if (placed === 'in_progress' || placed === 'both') {
    db.seed('Lists', [
      { ...listItem(USER_ID, 'IN_PROGRESS', id, createdAt), status: 'Ended' },
    ]);
  }
  if (placed === 'watched' || placed === 'both') {
    db.seed('Lists', [
      { ...listItem(USER_ID, 'WATCHED', id, createdAt), status: 'Ended' },
    ]);
  }
};

/** A budget that grants everything and counts what it was asked */
const countingBudget = () => {
  const counts = { refunds: 0, takes: 0 };
  const budget: ChangeBudget = {
    refund: () => {
      counts.refunds += 1;
    },
    take: () => {
      counts.takes += 1;
      return true;
    },
  };
  return { budget, counts };
};

beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  for (const id of SHOWS) {
    fakeShow({
      id,
      seasons: [{ airDate: '2020-01-01', episodes: EPISODES }],
      status: 'Ended',
    });
  }
  fakeShow({
    id: UNAIRED,
    seasons: [{ airDate: '2030-01-01', aired: 0, episodes: EPISODES }],
    status: 'In Production',
  });
});

/** Both sides of the 48-hour windows (a dropped batch, prefs changed lately) */
const hoursAgo = fc.constantFrom(1, 47, 49, 1000);

const slot = fc.record({
  hoursAgo,
  onWatchlist: fc.boolean(),
  placed: fc.constantFrom<Placed>('none', 'in_progress', 'watched', 'both'),
  // Prefs: paused, or changed (a skip), or none; changed when
  pref: fc.constantFrom('none', 'paused', 'changed'),
  prefHoursAgo: hoursAgo,
  watched: fc.integer({ max: EPISODES, min: 0 }),
});

/** The show TMDB lists nothing aired for, watched, in a list the job plans */
const unairedSlot = fc.record({
  placed: fc.constantFrom<Placed>('in_progress', 'watched', 'both'),
  prefsLately: fc.boolean(),
  watched: fc.integer({ max: EPISODES, min: 1 }),
});

describe('the nightly reconcile (lists-6, lists-7)', () => {
  it('heals what the stream missed, never undoes a hand removal, claims the cap only for a real change, and never overwrites a mark made meanwhile', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(slot, { maxLength: SHOWS.length, minLength: SHOWS.length }),
        fc.option(fc.integer({ max: SHOWS.length - 1, min: 0 }), {
          nil: undefined,
        }),
        unairedSlot,
        async (slots, contended, unaired) => {
          db.reset();
          vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
          seedUser();
          for (const [index, s] of slots.entries()) {
            const id = SHOWS[index]!;
            const at = new Date(NOW - s.hoursAgo * HOUR).toISOString();
            seedWatched(USER_ID, id, episodes(1, 1, s.watched), at);
            seedPlaced(id, s.placed, 1000 + index);
            if (s.onWatchlist) {
              db.seed('Lists', [listItem(USER_ID, 'WATCHLIST', id, 5)]);
            }
            if (s.pref !== 'none') {
              db.seed('Lists', [
                {
                  pk: `USER#${USER_ID}`,
                  seriesId: id,
                  sk: `PREF#SERIES#${id}`,
                  updatedAt: NOW - s.prefHoursAgo * HOUR,
                  ...(s.pref === 'paused' && {
                    paused: 'keep',
                    pausedAt: 1,
                  }),
                },
              ]);
            }
          }
          seedWatched(USER_ID, UNAIRED, episodes(1, 1, unaired.watched));
          seedPlaced(UNAIRED, unaired.placed, 2000);
          if (unaired.prefsLately) {
            db.seed('Lists', [
              {
                pk: `USER#${USER_ID}`,
                seriesId: UNAIRED,
                sk: `PREF#SERIES#${UNAIRED}`,
                updatedAt: NOW - HOUR,
              },
            ]);
          }
          const unairedBefore = listsOf(UNAIRED);
          const before = new Map(SHOWS.map((id) => [id, listsOf(id)]));
          const createdBefore = new Map(
            SHOWS.map((id) => [
              id,
              [
                itemOf('IN_PROGRESS', id)?.createdAt,
                itemOf('WATCHED', id)?.createdAt,
              ],
            ]),
          );

          // lists-6: a mark's stream sync re-puts the show between the job's read and its write
          const contendedId =
            contended === undefined ? undefined : SHOWS[contended]!;
          const send = db.send.bind(db);
          const spy = vi
            .spyOn(db, 'send')
            .mockImplementation(async (command) => {
              if (
                contendedId !== undefined &&
                command.constructor.name === 'TransactWriteItemsCommand' &&
                JSON.stringify(command.input).includes(`ITEM#${contendedId}"`)
              ) {
                db.seed('Lists', [
                  {
                    ...listItem(USER_ID, 'IN_PROGRESS', contendedId, 999_999),
                    status: 'Ended',
                  },
                ]);
              }
              return send(command);
            });
          const { budget, counts } = countingBudget();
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

          let changed = 0;
          for (const [index, s] of slots.entries()) {
            const id = SHOWS[index]!;
            const was = before.get(id)!;
            const now = listsOf(id);
            if (
              id === contendedId &&
              itemOf('IN_PROGRESS', id)?.createdAt === 999_999
            ) {
              // The mark's write stands; the job wrote nothing for this show
              expect(itemOf('IN_PROGRESS', id)?.createdAt).toBe(999_999);
              continue;
            }
            const truth =
              s.watched === 0
                ? 'none'
                : s.watched === EPISODES
                  ? 'watched'
                  : 'in_progress';
            const listed = s.placed !== 'none';
            const recent = s.hoursAgo < 48;
            const paused = s.pref === 'paused';
            const prefsLately = s.pref !== 'none' && s.prefHoursAgo < 48;
            if (
              listed &&
              (s.watched === 0 || s.placed === 'both' || prefsLately)
            ) {
              expect(now.inProgress).toBe(truth === 'in_progress');
              expect(now.watched).toBe(truth === 'watched');
            } else if (
              !listed &&
              s.watched > 0 &&
              recent &&
              !s.onWatchlist &&
              !paused
            ) {
              expect(now.inProgress).toBe(truth === 'in_progress');
              expect(now.watched).toBe(truth === 'watched');
            } else {
              // Lists that agree, a hand removal, a watchlist or paused show: as they were
              expect({
                inProgress: now.inProgress,
                watched: now.watched,
              }).toEqual({
                inProgress: was.inProgress,
                watched: was.watched,
              });
              expect([
                itemOf('IN_PROGRESS', id)?.createdAt,
                itemOf('WATCHED', id)?.createdAt,
              ]).toEqual(createdBefore.get(id));
            }
            if (
              now.inProgress !== was.inProgress ||
              now.watched !== was.watched
            ) {
              changed += 1;
            }
          }
          expect(counts.takes - counts.refunds).toBe(changed);
          // A plan that can't place its show changes nothing and claims
          // nothing: the only refund is the show a mark overtook
          expect(listsOf(UNAIRED)).toEqual(unairedBefore);
          const overtaken =
            contendedId !== undefined &&
            itemOf('IN_PROGRESS', contendedId)?.createdAt === 999_999;
          expect(counts.refunds).toBe(overtaken ? 1 : 0);
        },
      ),
      { numRuns: 40 },
    );
  });
});

describe('resyncShow (lists-8, lists-9, lists-10)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
  });

  it('parks the watchlist entry while the show is watched, and puts it back at its original place once nothing regular is', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ max: EPISODES, min: 1 }),
        fc.integer({ max: 1_700_000_000_000, min: 1 }),
        async (watched, addedAt) => {
          db.reset();
          seedUser();
          const id = SHOWS[1]!;
          db.seed('Lists', [listItem(USER_ID, 'WATCHLIST', id, addedAt)]);
          seedWatched(USER_ID, id, episodes(1, 1, watched));
          await resyncShow({ seriesId: id, userId: USER_ID });
          expect(listsOf(id)).toMatchObject({ parked: true, watchlist: false });

          // Every watch unmarked (or an Undo of the import that wrote them)
          for (const row of db.dump('Watched')) {
            db.table('Watched').delete({ pk: row.pk, sk: row.sk });
          }
          await resyncShow({ seriesId: id, userId: USER_ID });
          expect(listsOf(id)).toEqual({
            inProgress: false,
            parked: false,
            watched: false,
            watchlist: true,
          });
          expect(itemOf('WATCHLIST', id)?.createdAt).toBe(addedAt);
        },
      ),
      { numRuns: 30 },
    );
  });

  it('writes the summary and places the show independently: one failing never skips the other, and the failure is thrown after both', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ max: EPISODES, min: 0 }),
        fc.constantFrom<Placed>('none', 'in_progress', 'watched', 'both'),
        fc.constantFrom('none', 'summary', 'lists'),
        async (watched, placed, failing) => {
          db.reset();
          seedUser();
          const id = SHOWS[0]!;
          seedWatched(USER_ID, id, episodes(1, 1, watched));
          seedPlaced(id, placed, 1000);
          const send = db.send.bind(db);
          const spy = vi
            .spyOn(db, 'send')
            .mockImplementation(async (command) => {
              const input = JSON.stringify(command.input);
              const isListsWrite =
                command.constructor.name !== 'GetItemCommand' &&
                command.constructor.name !== 'QueryCommand' &&
                command.constructor.name !== 'BatchGetItemCommand' &&
                input.includes('"Lists"');
              const isSummary = input.includes('AGG#SHOW#');
              if (
                isListsWrite &&
                ((failing === 'summary' && isSummary) ||
                  (failing === 'lists' && !isSummary))
              ) {
                throw new Error('InternalServerError');
              }
              return send(command);
            });
          let threw = false;
          try {
            await resyncShow({ seriesId: id, userId: USER_ID });
          } catch {
            threw = true;
          } finally {
            spy.mockRestore();
          }
          expect(threw).toBe(failing !== 'none');
          const summary = db
            .dump('Lists')
            .find((item) => item.sk === `AGG#SHOW#${id}`);
          expect(summary !== undefined).toBe(failing !== 'summary');
          if (failing !== 'lists') {
            const truth =
              watched === 0
                ? 'none'
                : watched === EPISODES
                  ? 'watched'
                  : 'in_progress';
            const now = listsOf(id);
            expect(now.inProgress).toBe(truth === 'in_progress');
            expect(now.watched).toBe(truth === 'watched');
          }
        },
      ),
      { numRuns: 60 },
    );
  });

  it('never takes a watched show TMDB lists nothing aired for out of its lists, and only parks its watchlist entry', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ max: EPISODES, min: 1 }),
        fc.constantFrom<Placed>('none', 'in_progress', 'watched', 'both'),
        fc.boolean(),
        async (watched, placed, onWatchlist) => {
          db.reset();
          seedUser();
          seedWatched(USER_ID, UNAIRED, episodes(1, 1, watched));
          seedPlaced(UNAIRED, placed, 1000);
          if (onWatchlist) {
            db.seed('Lists', [listItem(USER_ID, 'WATCHLIST', UNAIRED, 5)]);
          }
          const before = listsOf(UNAIRED);
          await resyncShow({ seriesId: UNAIRED, userId: USER_ID });
          expect(listsOf(UNAIRED)).toEqual({
            inProgress: before.inProgress,
            parked: onWatchlist,
            watched: before.watched,
            watchlist: false,
          });
        },
      ),
      { numRuns: 30 },
    );
  });
});
