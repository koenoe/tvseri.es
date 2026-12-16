import { beforeEach, describe, expect, it, vi } from 'vitest';

import { WATCHING_NOW_SK } from '@/lib/db/list/keys';
import { backfillWatchingNow } from '@/lib/repair/watchingNow';

import { db } from './db';
import { personId as id, seedFollow, seedWatching } from './follows';
import { measureReads } from './readUnits';
import { request } from './request';
import { seedUser, USER_ID } from './seed';

const AT = Date.parse('2026-11-01T20:00:00Z');

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-12T12:00:00Z'));
});

const stored = () =>
  db.dump('Lists').filter((item) => item.sk === WATCHING_NOW_SK);

const setup = () => {
  seedUser({ id: USER_ID });
  seedUser({ id: id('watcher'), username: 'watcher' });
  seedUser({ deletionRequestedAt: 1, id: id('leaving'), username: 'leaving' });
  seedWatching(id('watcher'), 1, AT);
  seedWatching(id('leaving'), 2, AT);
  seedFollow(USER_ID, id('watcher'), 10);
};

describe('the watching-now backfill', () => {
  it('stores nothing on a dry run', async () => {
    setup();
    const report = await backfillWatchingNow({ write: false });
    expect(report).toMatchObject({ held: 0, members: 2, watching: 1 });
    expect(stored()).toEqual([]);
  });

  it('stores every member’s answer once, for the follow lists to read', async () => {
    setup();
    expect(await backfillWatchingNow({ write: true })).toMatchObject({
      held: 0,
      incomplete: 0,
      members: 2,
    });
    expect(stored().map((item) => item.pk)).not.toContain(
      `USER#${id('leaving')}`,
    );
    const { report } = await measureReads(() =>
      request(`/user/${USER_ID}/following?include=watching`, { as: USER_ID }),
    );
    // the follow Query alone: no In progress read
    expect(report.commands.QueryCommand).toBe(1);
    // the watcher's answer holds; the owner watches nothing, which the
    // first view that needs it stores
    expect(await backfillWatchingNow({ write: true })).toMatchObject({
      held: 1,
      members: 2,
    });
  });
});
