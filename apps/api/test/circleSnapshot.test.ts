import { CircleIdsSchema } from '@tvseri.es/schemas';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { db } from './db';
import { personId as id, seedFollow, unplacedStopPref } from './follows';
import { seedLibrary } from './library';
import { measureReads } from './readUnits';
import { request } from './request';
import { seedUser, USER_ID } from './seed';

const ME = USER_ID;

const person = (name: string, extra: Record<string, unknown> = {}) =>
  seedUser({ id: id(name), username: name, ...extra });

const circleIds = async () => {
  const response = await request('/me/circle-ids', { as: ME });
  expect(response.status).toBe(200);
  expect(response.headers.get('cache-control')).toBe('private, no-store');
  return v.parse(CircleIdsSchema, await response.json()).ids;
};

/** I follow mara and tom; tom stopped his only In progress show (40) */
const setup = () => {
  seedUser({ id: ME, username: 'me' });
  person('mara');
  person('tom');
  seedLibrary(ME, { WATCHED: [1, 2, 3, 4, 5] });
  seedLibrary(id('mara'), {
    FAVORITES: [1],
    IN_PROGRESS: [10],
    WATCHED: [1, 2],
    WATCHLIST: [20],
  });
  seedLibrary(id('tom'), { IN_PROGRESS: [40, 41], WATCHED: [3] });
  db.seed('Lists', [unplacedStopPref(id('tom'), 40)]);
  seedFollow(ME, id('mara'), 1000);
  seedFollow(ME, id('tom'), 1001);
};

describe('GET /me/circle-ids', () => {
  it('is every show the people you follow like, stopped, watch, finished or want', async () => {
    setup();
    expect([...(await circleIds())].sort((a, b) => a - b)).toEqual([
      1, 2, 3, 10, 20, 40, 41,
    ]);
  });

  it('is empty for someone who follows no one', async () => {
    seedUser({ id: ME });
    expect(await circleIds()).toEqual([]);
  });

  it('is signed-in only', async () => {
    setup();
    expect((await request('/me/circle-ids')).status).toBe(401);
  });

  it('leaves out people whose account is being deleted', async () => {
    setup();
    person('gone', { deletionRequestedAt: 1 });
    seedLibrary(id('gone'), { FAVORITES: [99] });
    seedFollow(ME, id('gone'), 1002);
    expect(await circleIds()).not.toContain(99);
  });

  it('reads the libraries once, then answers from the snapshot', async () => {
    setup();
    await circleIds();
    const { report } = await measureReads(() => circleIds());
    // the session's user and the snapshot: no library or follow reads
    expect(report.commands).toEqual({ GetItemCommand: 2 });
  });

  it('a follow or unfollow is seen at once', async () => {
    setup();
    person('ines');
    seedLibrary(id('ines'), { WATCHED: [77] });
    await circleIds();

    const followed = await request(`/user/${id('ines')}/follow`, {
      as: ME,
      method: 'POST',
    });
    expect(followed.status).toBe(200);
    expect(await circleIds()).toContain(77);

    const unfollowed = await request(`/user/${id('mara')}/unfollow`, {
      as: ME,
      method: 'DELETE',
    });
    expect(unfollowed.status).toBe(200);
    const ids = await circleIds();
    expect(ids).not.toContain(10);
    expect(ids).not.toContain(20);
  });

  it('keeps the closest matches when there are more than 20 people', async () => {
    seedUser({ id: ME, username: 'me' });
    seedLibrary(ME, { FAVORITES: [1, 2, 3], WATCHED: [1, 2, 3, 4, 5] });
    // 24 strangers (nothing shared) followed last, one twin followed first
    for (let index = 0; index < 24; index++) {
      const name = `p${String(index).padStart(2, '0')}`;
      person(name);
      seedLibrary(id(name), { WATCHED: [1000 + index] });
      seedFollow(ME, id(name), 2000 + index);
    }
    person('twin');
    seedLibrary(id('twin'), {
      FAVORITES: [1, 2, 3, 500],
      WATCHED: [1, 2, 3, 4, 5],
    });
    seedFollow(ME, id('twin'), 1000);
    const ids = await circleIds();
    expect(ids).toContain(500);
    // 20 people: the twin and 19 of the strangers
    expect(ids).toHaveLength(1 + 5 + 19);
  });

  it('holds at most 5,000 ids, the closest match’s first', async () => {
    seedUser({ id: ME, username: 'me' });
    seedLibrary(ME, { FAVORITES: [1, 2, 3], WATCHED: [1, 2, 3, 4, 5] });
    person('close');
    seedLibrary(id('close'), {
      FAVORITES: [1, 2, 3],
      WATCHED: [
        1,
        2,
        3,
        4,
        5,
        ...Array.from({ length: 2000 }, (_, i) => 10_000 + i),
      ],
    });
    person('far');
    seedLibrary(id('far'), {
      WATCHED: Array.from({ length: 4000 }, (_, i) => 20_000 + i),
    });
    seedFollow(ME, id('far'), 1000);
    seedFollow(ME, id('close'), 1001);
    const ids = await circleIds();
    expect(ids).toHaveLength(5000);
    expect(ids).toContain(10_000 + 1999);
  });

  it('builds once for concurrent reads of one viewer', async () => {
    setup();
    const { report } = await measureReads(() =>
      Promise.all([circleIds(), circleIds(), circleIds()]),
    );
    // one follow list, my library and two people's (two Queries each)
    expect(report.commands.QueryCommand).toBe(1 + 2 + 2 * 2);
  });
});
