import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  resyncShow,
  syncListsForMark,
  validateUserLists,
} from '@/lib/listSync';
import type { ChangeBudget } from '@/lib/listSync/budget';
import { db } from './db';
import { fakeShow } from './fixtures/tmdb';
import { episodes, listItem, seedWatched } from './library';
import { seedUser, USER_ID } from './seed';
import { listItems } from './stream';

/**
 * Up to date vs Finished: where each writer puts a caught-up show (the
 * transition table, rows 1-2 and 6-10 of the shelves design)
 */

// The API keeps TMDB shows in module caches: one id per show
let nextShow = 8700;
const newShow = (
  seasons: Parameters<typeof fakeShow>[0]['seasons'],
  options: Readonly<{
    status?: string;
    /** The next episode to air: its date, season and episode */
    next?: readonly [string, number, number];
  }> = {},
) => {
  nextShow += 1;
  fakeShow({
    ...(options.next && {
      extra: {
        next_episode_to_air: {
          air_date: options.next[0],
          episode_number: options.next[2],
          id: 2,
          name: 'Next',
          season_number: options.next[1],
        },
      },
    }),
    id: nextShow,
    seasons,
    status: options.status ?? 'Returning Series',
  });
  return nextShow;
};

const MONDAY = Date.UTC(2026, 10, 9, 3);
const TUESDAY = Date.UTC(2026, 10, 10, 3);
const LAST_WATCH = '2025-03-01T20:00:00Z';

const seedListItem = (
  list: string,
  id: number,
  createdAt: number,
  status = 'Returning Series',
) => db.seed('Lists', [{ ...listItem(USER_ID, list, id, createdAt), status }]);

const item = (list: string, id: number) =>
  listItems(USER_ID).find((row) => row.sk === `LIST#${list}#ITEM#${id}`);

/** Which of the placed lists (and Resuming soon) hold the show */
const listsOf = (id: number) =>
  ['IN_PROGRESS', 'UP_TO_DATE', 'WATCHED', 'RESUMING_SOON'].filter((list) =>
    item(list, id),
  );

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

const nightly = (
  options: Readonly<{ isFullCheck?: boolean; renewal?: boolean }> = {},
) => {
  const { budget, counts } = countingBudget();
  return validateUserLists({
    budget,
    isFullCheck: options.isFullCheck ?? false,
    renewal: options.renewal,
    userId: USER_ID,
  }).then(() => counts);
};

beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  seedUser();
});

describe('a watch that catches up (rows 1-2: the stream and the mark request)', () => {
  it('the stream puts a running series in Up to date and a series that is over in Finished', async () => {
    vi.useFakeTimers({ now: TUESDAY, toFake: ['Date'] });
    const running = newShow([{ airDate: '2020-01-01', episodes: 3 }]);
    const over = newShow([{ airDate: '2020-01-01', episodes: 3 }], {
      status: 'Ended',
    });
    for (const show of [running, over]) {
      seedWatched(USER_ID, show, episodes(1, 1, 3), LAST_WATCH);
      seedListItem('IN_PROGRESS', show, 1);
      await resyncShow({ seriesId: show, userId: USER_ID });
    }

    expect(listsOf(running)).toEqual(['UP_TO_DATE']);
    expect(item('UP_TO_DATE', running)).toMatchObject({
      createdAt: Date.parse(LAST_WATCH) + 2000,
    });
    expect(listsOf(over)).toEqual(['WATCHED']);
  });

  it('a cancelled series whose last episodes still air is Up to date, not Finished', async () => {
    vi.useFakeTimers({ now: TUESDAY, toFake: ['Date'] });
    const show = newShow([{ airDate: '2026-10-01', aired: 6, episodes: 8 }], {
      next: ['2026-11-12', 1, 7],
      status: 'Canceled',
    });
    seedWatched(USER_ID, show, episodes(1, 1, 6), LAST_WATCH);

    await syncListsForMark(USER_ID, [show]);

    expect(listsOf(show)).toEqual(['UP_TO_DATE']);
  });

  it('the mark request moves a legacy Finished running series to Up to date, Resuming soon kept', async () => {
    vi.useFakeTimers({ now: TUESDAY, toFake: ['Date'] });
    const show = newShow([{ airDate: '2020-01-01', episodes: 3 }]);
    seedWatched(USER_ID, show, episodes(1, 1, 3), LAST_WATCH);
    seedListItem('WATCHED', show, 1);
    seedListItem('RESUMING_SOON', show, 1);

    await syncListsForMark(USER_ID, [show]);

    expect(listsOf(show)).toEqual(['UP_TO_DATE', 'RESUMING_SOON']);
  });
});

describe('nightly: Up to date shows (rows 6, 7, 10)', () => {
  it('row 6: a new episode moves an Up to date show to In progress, stamped now, for one slot of the cap', async () => {
    vi.useFakeTimers({ now: TUESDAY, toFake: ['Date'] });
    const show = newShow([{ airDate: '2026-10-01', aired: 5, episodes: 8 }]);
    seedWatched(USER_ID, show, episodes(1, 1, 4), LAST_WATCH);
    seedListItem('UP_TO_DATE', show, Date.parse(LAST_WATCH));
    seedListItem('RESUMING_SOON', show, 1);

    const counts = await nightly();

    expect(listsOf(show)).toEqual(['IN_PROGRESS']);
    expect(item('IN_PROGRESS', show)).toMatchObject({ createdAt: TUESDAY });
    expect(counts.takes - counts.refunds).toBe(1);
  });

  it('row 7: a series that ended with nothing left to air moves to Finished on any night, its place kept', async () => {
    vi.useFakeTimers({ now: TUESDAY, toFake: ['Date'] });
    const show = newShow([{ airDate: '2020-01-01', episodes: 4 }], {
      status: 'Ended',
    });
    seedWatched(USER_ID, show, episodes(1, 1, 4), LAST_WATCH);
    seedListItem('UP_TO_DATE', show, 12345);
    seedListItem('RESUMING_SOON', show, 1);

    const counts = await nightly();

    expect(listsOf(show)).toEqual(['WATCHED']);
    expect(item('WATCHED', show)).toMatchObject({ createdAt: 12345 });
    expect(counts.takes - counts.refunds).toBe(1);
  });

  it('a still running series stays Up to date, untouched and for no slot', async () => {
    vi.useFakeTimers({ now: MONDAY, toFake: ['Date'] });
    const show = newShow([{ airDate: '2020-01-01', episodes: 4 }]);
    seedWatched(USER_ID, show, episodes(1, 1, 4), LAST_WATCH);
    seedListItem('UP_TO_DATE', show, 12345);
    const before = listItems(USER_ID);

    const counts = await nightly({ isFullCheck: true });

    expect(listItems(USER_ID)).toEqual(before);
    expect(counts.takes).toBe(0);
  });

  it('row 10: an Up to date show whose next episode airs within 14 days goes to Resuming soon', async () => {
    vi.useFakeTimers({ now: TUESDAY, toFake: ['Date'] });
    const show = newShow([{ airDate: '2020-01-01', episodes: 4 }], {
      next: ['2026-11-17', 2, 1],
    });
    seedWatched(USER_ID, show, episodes(1, 1, 4), LAST_WATCH);
    seedListItem('UP_TO_DATE', show, 12345);

    await nightly();

    expect(listsOf(show)).toEqual(['UP_TO_DATE', 'RESUMING_SOON']);
  });

  it('row 10, before the migration: a legacy Finished running show still goes to Resuming soon', async () => {
    vi.useFakeTimers({ now: TUESDAY, toFake: ['Date'] });
    const show = newShow([{ airDate: '2020-01-01', episodes: 4 }], {
      next: ['2026-11-17', 2, 1],
    });
    seedWatched(USER_ID, show, episodes(1, 1, 4), LAST_WATCH);
    seedListItem('WATCHED', show, 12345);

    await nightly();

    expect(listsOf(show)).toEqual(['WATCHED', 'RESUMING_SOON']);
  });
});

describe('nightly: legacy Finished running shows (rows 8, 9)', () => {
  it('row 8: a new episode still moves one to In progress', async () => {
    vi.useFakeTimers({ now: TUESDAY, toFake: ['Date'] });
    const show = newShow([{ airDate: '2026-10-01', aired: 5, episodes: 8 }]);
    seedWatched(USER_ID, show, episodes(1, 1, 4), LAST_WATCH);
    seedListItem('WATCHED', show, Date.parse(LAST_WATCH));

    await nightly();

    expect(listsOf(show)).toEqual(['IN_PROGRESS']);
    expect(item('IN_PROGRESS', show)).toMatchObject({ createdAt: TUESDAY });
  });

  it('row 9, switched off (default): a caught-up running show stays in Finished, even on the full check and with prefs changed lately', async () => {
    vi.useFakeTimers({ now: MONDAY, toFake: ['Date'] });
    const show = newShow([{ airDate: '2020-01-01', episodes: 4 }]);
    seedWatched(USER_ID, show, episodes(1, 1, 4), LAST_WATCH);
    seedListItem('WATCHED', show, 12345);
    db.seed('Lists', [
      {
        pk: `USER#${USER_ID}`,
        seriesId: show,
        sk: `PREF#SERIES#${show}`,
        skipped: [],
        updatedAt: MONDAY - 60_000,
      },
    ]);
    const before = listItems(USER_ID);

    const counts = await nightly({ isFullCheck: true });

    expect(listItems(USER_ID)).toEqual(before);
    expect(counts.takes).toBe(0);
  });

  it('row 9, switched on: a renewed series moves from Finished to Up to date, its place kept', async () => {
    vi.useFakeTimers({ now: TUESDAY, toFake: ['Date'] });
    const show = newShow([{ airDate: '2020-01-01', episodes: 4 }]);
    seedWatched(USER_ID, show, episodes(1, 1, 4), LAST_WATCH);
    seedListItem('WATCHED', show, 12345);

    await nightly({ renewal: true });

    expect(listsOf(show)).toEqual(['UP_TO_DATE']);
    expect(item('UP_TO_DATE', show)).toMatchObject({ createdAt: 12345 });
  });
});

describe('nightly reconcile knows Up to date', () => {
  it('a recently caught-up Up to date show is listed: not planned again', async () => {
    vi.useFakeTimers({ now: TUESDAY, toFake: ['Date'] });
    const show = newShow([{ airDate: '2020-01-01', episodes: 4 }]);
    const recent = new Date(TUESDAY - 60 * 60 * 1000).toISOString();
    seedWatched(USER_ID, show, episodes(1, 1, 4), recent);
    seedListItem('UP_TO_DATE', show, Date.parse(recent) + 3000);
    const before = listItems(USER_ID);

    const counts = await nightly();

    expect(listItems(USER_ID)).toEqual(before);
    expect(counts.takes).toBe(0);
  });

  it('a show in Up to date and In progress keeps the list its plan names', async () => {
    vi.useFakeTimers({ now: TUESDAY, toFake: ['Date'] });
    const show = newShow([{ airDate: '2020-01-01', episodes: 4 }]);
    seedWatched(USER_ID, show, episodes(1, 1, 2), LAST_WATCH);
    seedListItem('UP_TO_DATE', show, 1);
    seedListItem('IN_PROGRESS', show, 1);

    await nightly();

    expect(listsOf(show)).toEqual(['IN_PROGRESS']);
  });

  it('an Up to date show with nothing regular watched leaves every list', async () => {
    vi.useFakeTimers({ now: TUESDAY, toFake: ['Date'] });
    const show = newShow([{ airDate: '2020-01-01', episodes: 4 }]);
    seedListItem('UP_TO_DATE', show, 1);
    seedListItem('RESUMING_SOON', show, 1);

    await nightly();

    expect(listsOf(show)).toEqual([]);
  });
});
