import { WatchingNowSchema } from '@tvseri.es/schemas';
import * as v from 'valibot';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { prefSk, userPk } from '@/lib/db/list/keys';

import { db } from './db';
import { requestedUrls, resetRequests } from './fakeHttp';
import { fakeShow } from './fixtures/tmdb';
import {
  personId as id,
  seedFollow,
  seedRollups,
  seedWatching,
  unplacedStopPref as stopped,
} from './follows';
import { listItem, tmdbEpisode } from './library';
import { measureReads } from './readUnits';
import { request } from './request';
import { OTHER_USER_ID, seedUser, USER_ID } from './seed';

const OWNER = USER_ID;
const VIEWER = OTHER_USER_ID;

const AT = Date.parse('2026-11-01T20:00:00Z');
const HOUR = 3_600_000;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-12T12:00:00Z'));
});

/**
 * The owner follows watcher (watching 1, then 2), stopper (3, then 4,
 * stopped), idle (finished 5) and allstopped (6 to 11, all but the oldest
 * stopped)
 */
const setup = () => {
  seedUser({ id: OWNER });
  seedUser({ id: VIEWER });
  for (const name of ['watcher', 'stopper', 'idle', 'allstopped']) {
    seedUser({ id: id(name), username: name });
  }
  seedWatching(id('watcher'), 1, AT + HOUR);
  seedWatching(id('watcher'), 2, AT + 2 * HOUR);
  seedWatching(id('stopper'), 3, AT + HOUR);
  seedWatching(id('stopper'), 4, AT + 3 * HOUR);
  db.seed('Lists', [
    stopped(id('stopper'), 4),
    listItem(id('idle'), 'WATCHED', 5, AT),
  ]);
  [6, 7, 8, 9, 10, 11].forEach((show, index) => {
    seedWatching(id('allstopped'), show, AT + (10 - index) * HOUR);
  });
  db.seed(
    'Lists',
    [6, 7, 8, 9, 10].map((show) => stopped(id('allstopped'), show)),
  );
  ['watcher', 'stopper', 'idle', 'allstopped'].forEach((name, index) => {
    seedFollow(OWNER, id(name), 10 + index);
  });
  seedFollow(id('watcher'), OWNER, 50);
};

const page = async (path: string) => {
  const response = await request(path, { as: VIEWER });
  expect(response.status).toBe(200);
  return (await response.json()) as {
    items: Array<{ username: string; watching?: unknown }>;
  };
};

describe('?include=watching on the follow lists', () => {
  it('adds what each person is watching, stopped shows skipped', async () => {
    setup();
    const { items } = await page(
      `/user/${OWNER}/following?include=watching&limit=24`,
    );
    const byName = Object.fromEntries(
      items.map((item) => [item.username, item.watching]),
    );
    expect(byName).toEqual({
      // Up next's first series: past the five most recent, all stopped
      allstopped: { seriesId: 11, slug: 'show-11', title: 'Show 11' },
      idle: null,
      stopper: { seriesId: 3, slug: 'show-3', title: 'Show 3' },
      watcher: { seriesId: 2, slug: 'show-2', title: 'Show 2' },
    });
    for (const watching of Object.values(byName)) {
      if (watching) {
        v.parse(WatchingNowSchema, watching);
      }
    }
    const followers = await page(`/user/${OWNER}/followers?include=watching`);
    expect(followers.items.map((item) => item.watching)).toEqual([
      { seriesId: 2, slug: 'show-2', title: 'Show 2' },
    ]);
  });

  it('skips a series the person waits to binge while its season airs (#1019)', async () => {
    setup();
    // Series 2's season is still airing, and its binge day has gone by: the
    // wait holds until the season is all out, whatever day was named
    fakeShow({
      extra: { next_episode_to_air: tmdbEpisode(1, 3, '2026-11-20') },
      id: 2,
      seasons: [{ airDate: '2026-10-30', aired: 2, episodes: 3 }],
      status: 'Returning Series',
    });
    db.seed('Lists', [
      {
        pk: userPk(id('watcher')),
        seriesId: 2,
        sk: prefSk(2),
        waitAt: AT,
        waitSeason: 1,
        waitUntil: '2026-11-05',
      },
    ]);
    const { items } = await page(
      `/user/${OWNER}/following?include=watching&limit=24`,
    );
    const watcher = items.find((item) => item.username === 'watcher');
    expect(watcher?.watching).toEqual({
      seriesId: 1,
      slug: 'show-1',
      title: 'Show 1',
    });
  });

  it('says the series waited for once its season is all out, the next UTC day', async () => {
    setup();
    // Series 2's finale airs tomorrow: the wait ends then, with no write
    fakeShow({
      extra: {
        next_episode_to_air: {
          ...tmdbEpisode(1, 3, '2026-11-13'),
          episode_type: 'finale',
        },
      },
      id: 2,
      seasons: [{ airDate: '2026-10-30', aired: 2, episodes: 3 }],
      status: 'Returning Series',
    });
    db.seed('Lists', [
      {
        pk: userPk(id('watcher')),
        seriesId: 2,
        sk: prefSk(2),
        waitAt: AT,
        waitSeason: 1,
      },
    ]);
    const watcherSays = async () =>
      (
        await page(`/user/${OWNER}/following?include=watching&limit=24`)
      ).items.find((item) => item.username === 'watcher')?.watching;
    expect(await watcherSays()).toMatchObject({ seriesId: 1 });
    vi.setSystemTime(new Date('2026-11-13T00:05:00Z'));
    expect(await watcherSays()).toMatchObject({ seriesId: 2 });
  });

  it('says a snoozed series again once its snooze ends, later that day', async () => {
    setup();
    db.seed('Lists', [
      {
        paused: 'snooze',
        pausedAt: Date.now() - HOUR,
        pk: userPk(id('watcher')),
        seriesId: 2,
        sk: prefSk(2),
        snoozedUntil: Date.now() + 3 * HOUR,
      },
    ]);
    const watcherSays = async () =>
      (
        await page(`/user/${OWNER}/following?include=watching&limit=24`)
      ).items.find((item) => item.username === 'watcher')?.watching;
    expect(await watcherSays()).toMatchObject({ seriesId: 1 });
    vi.setSystemTime(Date.now() + 4 * HOUR);
    expect(await watcherSays()).toMatchObject({ seriesId: 2 });
  });

  it('asks TMDB at most 20 times for a page of people whose series it has no facts of', async () => {
    seedUser({ id: OWNER });
    seedUser({ id: VIEWER });
    for (let index = 0; index < 24; index++) {
      const name = `cold${index}`;
      seedUser({ id: id(name), username: name });
      // two series each, none stored yet: 48 to read, 20 asked
      seedWatching(id(name), 100 + index * 2, AT + index * HOUR);
      seedWatching(id(name), 101 + index * 2, AT + index * HOUR - 1);
      seedFollow(OWNER, id(name), 10 + index);
    }
    resetRequests();
    const { items } = await page(
      `/user/${OWNER}/following?include=watching&limit=24`,
    );
    const tmdbDetails = requestedUrls().filter((url) =>
      /^\/3\/tv\/\d+$/.test(url.pathname),
    );
    expect(tmdbDetails.length).toBeLessThanOrEqual(20);
    expect(items).toHaveLength(24);
  });

  it('leaves the answer as it was without include', async () => {
    setup();
    const { items } = await page(`/user/${OWNER}/following`);
    expect(items.every((item) => !('watching' in item))).toBe(true);
  });

  it('400s a limit above 24 or another include', async () => {
    setup();
    for (const query of [
      'include=watching&limit=25',
      'include=facts',
      'include=watching&limit=100',
    ]) {
      const response = await request(`/user/${OWNER}/following?${query}`, {
        as: VIEWER,
      });
      expect(response.status).toBe(400);
    }
    expect(
      (await request(`/user/${OWNER}/following?limit=100`, { as: VIEWER }))
        .status,
    ).toBe(200);
  });

  it('reads what each row watches as stored, in one read (measured)', async () => {
    setup();
    for (const name of ['watcher', 'stopper', 'allstopped']) {
      await seedRollups(id(name));
    }
    // A first view stores the series' facts and what each row watches
    await request(`/user/${OWNER}/following?include=watching&limit=24`, {
      as: VIEWER,
    });
    const { report } = await measureReads(() =>
      request(`/user/${OWNER}/following?include=watching&limit=24`, {
        as: VIEWER,
      }),
    );
    console.info('following include=watching reads', JSON.stringify(report));
    // the follow Query; the users' BatchGets and one of what the 4 watch;
    // no TMDB, never the Watched table
    expect(report.commands.QueryCommand).toBe(1);
    expect(report.commands.BatchGetItemCommand).toBe(2 + 1);
    expect(report.rru.Watched ?? 0).toBe(0);
    expect(report.rru.Lists).toBeLessThanOrEqual(2);
  });

  it('works out a row live while its answer isn’t stored (measured)', async () => {
    setup();
    for (const name of ['watcher', 'stopper', 'allstopped']) {
      await seedRollups(id(name));
    }
    // facts stored by a view; then a new day: nothing stored holds
    await request(`/user/${OWNER}/following?include=watching&limit=24`, {
      as: VIEWER,
    });
    vi.setSystemTime(new Date('2026-11-13T00:30:00Z'));
    const { report } = await measureReads(() =>
      request(`/user/${OWNER}/following?include=watching&limit=24`, {
        as: VIEWER,
      }),
    );
    // the follow Query + one In progress Query per row; for the three rows
    // with series in progress, one BatchGetItem each of prefs, summaries and
    // facts; the users' BatchGets and one of what is stored
    expect(report.commands.QueryCommand).toBe(1 + 4);
    expect(report.commands.BatchGetItemCommand).toBe(2 + 1 + 3 * 3);
    expect(report.rru.Watched ?? 0).toBe(0);
  });
});
