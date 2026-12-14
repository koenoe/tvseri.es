import { WatchingNowSchema } from '@tvseri.es/schemas';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { prefSk, userPk } from '@/lib/db/list/keys';

import { db } from './db';
import {
  personId as id,
  seedFollow,
  unplacedStopPref as stopped,
} from './follows';
import { listItem } from './library';
import { measureReads } from './readUnits';
import { request } from './request';
import { OTHER_USER_ID, seedUser, USER_ID } from './seed';

const OWNER = USER_ID;
const VIEWER = OTHER_USER_ID;

/** The owner follows watcher (in progress), stopper (latest stopped), idle (nothing) and allstopped (5 stopped) */
const setup = () => {
  seedUser({ id: OWNER });
  seedUser({ id: VIEWER });
  for (const name of ['watcher', 'stopper', 'idle', 'allstopped']) {
    seedUser({ id: id(name), username: name });
  }
  db.seed('Lists', [
    listItem(id('watcher'), 'IN_PROGRESS', 1, 100),
    listItem(id('watcher'), 'IN_PROGRESS', 2, 200),
    listItem(id('stopper'), 'IN_PROGRESS', 3, 100),
    listItem(id('stopper'), 'IN_PROGRESS', 4, 300),
    stopped(id('stopper'), 4),
    listItem(id('idle'), 'WATCHED', 5, 100),
    ...[6, 7, 8, 9, 10, 11].map((show, index) =>
      listItem(id('allstopped'), 'IN_PROGRESS', show, 1000 - index),
    ),
    ...[6, 7, 8, 9, 10].map((show) => stopped(id('allstopped'), show)),
  ]);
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
      // all five most recent are stopped: the API stops there
      allstopped: null,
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

  it('skips a show the person set to wait to binge (#1019)', async () => {
    setup();
    db.seed('Lists', [
      {
        pk: userPk(id('watcher')),
        seriesId: 2,
        sk: prefSk(2),
        waitAt: 250,
        waitSeason: 1,
        waitUntil: '2099-12-31',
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

  it('costs a Query and a BatchGetItem per row (measured)', async () => {
    setup();
    const { report } = await measureReads(() =>
      request(`/user/${OWNER}/following?include=watching&limit=24`, {
        as: VIEWER,
      }),
    );
    console.info('following include=watching reads', JSON.stringify(report));
    // the follow Query + one gsi2 Query per row; prefs BatchGets for rows with items
    expect(report.commands.QueryCommand).toBe(1 + 4);
    expect(report.rru.Lists).toBeLessThanOrEqual(4 * 1.5);
  });
});
