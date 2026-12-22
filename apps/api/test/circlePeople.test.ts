import { CirclePeopleSchema } from '@tvseri.es/schemas';
import * as v from 'valibot';
import { describe, expect, it, vi } from 'vitest';

import { getSeriesFacts } from '@/lib/seriesFacts';

import { db } from './db';
import {
  personId as id,
  seedFollow,
  seedRollups,
  seedStarted,
} from './follows';
import { seedLibrary } from './library';
import { measureReads } from './readUnits';
import { request } from './request';
import { seedUser, USER_ID } from './seed';

const ME = USER_ID;

const person = (name: string, extra: Record<string, unknown> = {}) =>
  seedUser({ id: id(name), username: name, ...extra });

const MY_LIBRARY = {
  FAVORITES: [1, 2, 3],
  IN_PROGRESS: [20, 21],
  WATCHED: [1, 2, 3, 4, 5, 6, 7, 8],
  WATCHLIST: [30],
};

/**
 * I follow close and twin (same score: by username), mid (lower), few
 * (under 5 shared: no level), gone (deletion pending, never listed);
 * fan and close follow me; I don't follow fan back.
 */
const setup = () => {
  seedUser({ followerCount: 2, followingCount: 5, id: ME, username: 'me' });
  person('close');
  person('twin');
  person('mid');
  person('few');
  person('fan');
  person('gone', { deletionRequestedAt: 1 });
  seedLibrary(ME, MY_LIBRARY);
  seedLibrary(id('close'), {
    FAVORITES: [1, 2, 3],
    IN_PROGRESS: [40, 41],
    WATCHED: [1, 2, 3, 4, 5, 6, 7, 8],
  });
  seedLibrary(id('twin'), {
    FAVORITES: [1, 2, 3],
    WATCHED: [1, 2, 3, 4, 5, 6, 7, 8],
  });
  seedLibrary(id('mid'), { WATCHED: [1, 2, 3, 4, 5, 20] });
  seedLibrary(id('few'), { IN_PROGRESS: [42], WATCHED: [1, 30] });
  seedLibrary(id('fan'), { IN_PROGRESS: [43] });
  // close stopped their most recent In progress show (40)
  db.seed('Lists', [
    {
      paused: 'stop',
      pausedAt: 5,
      pk: `USER#${id('close')}`,
      sk: 'PREF#SERIES#40',
    },
  ]);
  ['few', 'mid', 'twin', 'close', 'gone'].forEach((name, index) => {
    seedFollow(ME, id(name), 1000 + index);
  });
  seedFollow(id('close'), ME, 2000);
  seedFollow(id('fan'), ME, 2001);
  // what they are watching is their Up next: series out, episodes watched
  const watching: ReadonlyArray<readonly [string, number, number]> = [
    ['close', 40, 2],
    ['close', 41, 1],
    ['few', 42, 1],
    ['fan', 43, 1],
  ];
  for (const [name, show, daysAgo] of watching) {
    seedStarted(id(name), show, Date.now() - daysAgo * 86_400_000);
  }
};

const circle = async (as = ME) => {
  const response = await request('/me/circle/people', { as });
  expect(response.status).toBe(200);
  expect(response.headers.get('cache-control')).toBe('private, no-store');
  return v.parse(CirclePeopleSchema, await response.json());
};

describe('GET /me/circle/people', () => {
  it('ranks follows by match, no level last; then everyone who follows you, newest first', async () => {
    setup();
    const people = await circle();
    expect(people.following.map((row) => row.username)).toEqual([
      'close',
      'twin',
      'mid',
      'few',
    ]);
    expect(people.following[0]).toEqual({
      following: true,
      followsYou: true,
      id: id('close'),
      match: {
        // 3 both-favourite × 3 + 5 both-finished × 2 = 19: low
        level: 'low',
        sharedCount: 8,
        sharedShows: [
          { id: 1, relation: 'both-favourite', title: 'Show 1' },
          { id: 2, relation: 'both-favourite', title: 'Show 2' },
          { id: 3, relation: 'both-favourite', title: 'Show 3' },
        ],
      },
      username: 'close',
      // 40 is newer but stopped
      watching: { seriesId: 41, slug: 'show-41', title: 'Show 41' },
    });
    expect(people.following[3]?.match.level).toBeNull();
    expect(people.following[3]?.watching?.seriesId).toBe(42);
    expect(people.following[1]?.watching).toBeNull();
    expect(
      people.followers.map((row) => [row.username, row.following]),
    ).toEqual([
      ['fan', false],
      ['close', true],
    ]);
    expect(people.followers.every((row) => row.followsYou)).toBe(true);
    // the same person, the same row in both lists
    expect(people.followers[1]).toEqual(people.following[0]);
    expect(people.capped).toBe(false);
    expect(people.followingCount).toBe(5);
    expect(people.followerCount).toBe(2);
  });

  it('matches /user/:id/match for the same pair', async () => {
    setup();
    const people = await circle();
    const response = await request(`/user/${id('mid')}/match`, { as: ME });
    const { match } = (await response.json()) as {
      match: { level: string | null; sharedCount: number };
    };
    const row = people.following.find((entry) => entry.username === 'mid')!;
    expect(row.match).toMatchObject({
      level: match.level,
      sharedCount: match.sharedCount,
    });
  });

  it('lists your followers when you follow every one of them back', async () => {
    seedUser({ followerCount: 2, followingCount: 2, id: ME });
    for (const [index, name] of ['close', 'fan'].entries()) {
      person(name);
      seedFollow(ME, id(name), 1000 + index);
      seedFollow(id(name), ME, 2000 + index);
    }
    const people = await circle();
    expect(people.followers.map((row) => row.username)).toEqual([
      'fan',
      'close',
    ]);
  });

  it('follows nobody: empty lists, the counts kept', async () => {
    seedUser({ followerCount: 0, followingCount: 3, id: ME });
    const people = await circle();
    expect(people).toEqual({
      capped: false,
      followerCount: 0,
      followers: [],
      following: [],
      followingCount: 3,
    });
  });

  it('is signed-in only and uses the token user', async () => {
    setup();
    expect((await request('/me/circle/people')).status).toBe(401);
    const fan = await circle(id('fan'));
    expect(fan.following.map((row) => row.username)).toEqual(['me']);
    expect(fan.following[0]?.followsYou).toBe(false);
  });

  it('caps each list at 100 rows, the most recent: following many leaves the followers in', async () => {
    seedUser({ id: ME });
    for (let index = 0; index < 105; index++) {
      const name = `p${String(index).padStart(3, '0')}`;
      person(name);
      seedFollow(ME, id(name), 1000 + index);
    }
    person('fan');
    seedFollow(id('fan'), ME, 5000);
    const people = await circle();
    expect(people.following).toHaveLength(100);
    expect(people.followers.map((row) => row.username)).toEqual(['fan']);
    expect(people.capped).toBe(true);
    // the most recent follows
    expect(people.following.some((row) => row.username === 'p104')).toBe(true);
    expect(people.following.some((row) => row.username === 'p000')).toBe(false);
  });

  it('reads one library per person and what they watch as stored (measured)', async () => {
    setup();
    for (const name of ['close', 'few', 'fan']) {
      await seedRollups(id(name));
    }
    // A first view stores the series' facts and what each person watches
    await request('/me/circle/people', { as: ME });
    const { report } = await measureReads(() =>
      request('/me/circle/people', { as: ME }),
    );
    console.info('circle reads per view', JSON.stringify(report));
    // 2 follow Queries + my library (2) + 5 people × library (2); one users
    // BatchGet each list and one of what the 5 are watching
    expect(report.commands.QueryCommand).toBe(2 + 2 + 5 * 2);
    expect(report.commands.BatchGetItemCommand).toBe(2 + 1);
    expect(report.rru.Watched ?? 0).toBe(0);
  });

  it('works out what someone watches again on a new UTC day (measured)', async () => {
    vi.useFakeTimers({
      now: Date.parse('2026-11-12T23:00:00Z'),
      toFake: ['Date'],
    });
    try {
      setup();
      for (const name of ['close', 'few', 'fan']) {
        await seedRollups(id(name));
      }
      await request('/me/circle/people', { as: ME });
      vi.setSystemTime(Date.parse('2026-11-13T00:30:00Z'));
      const { report } = await measureReads(() =>
        request('/me/circle/people', { as: ME }),
      );
      // as above, and each person's In progress (a consistent Query of the
      // table) and, for the 3 with series in progress, one BatchGet each of
      // prefs, summaries and facts; the answers stored again for the day
      expect(report.commands.QueryCommand).toBe(2 + 2 + 5 * 3);
      expect(report.commands.BatchGetItemCommand).toBe(2 + 1 + 3 * 3);
      const again = await measureReads(() =>
        request('/me/circle/people', { as: ME }),
      );
      expect(again.report.commands.BatchGetItemCommand).toBe(2 + 1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('8 follows and 2 followers with 300-show libraries (measured)', async () => {
    const big = (offset: number) => ({
      FAVORITES: Array.from({ length: 90 }, (_, i) => offset + i),
      IN_PROGRESS: Array.from({ length: 60 }, (_, i) => offset + 300 + i),
      WATCHED: Array.from({ length: 200 }, (_, i) => offset + i),
      WATCHLIST: Array.from({ length: 40 }, (_, i) => offset + 400 + i),
    });
    seedUser({ id: ME });
    seedLibrary(ME, big(0));
    for (let index = 0; index < 10; index++) {
      const name = `big${index}`;
      person(name);
      seedLibrary(id(name), big(index * 20));
      if (index < 8) {
        seedFollow(ME, id(name), 1000 + index);
      } else {
        seedFollow(id(name), ME, 1000 + index);
      }
    }
    // each In progress series started, out and summarised, as in production
    for (let index = 0; index < 10; index++) {
      const userId = id(`big${index}`);
      for (const show of big(index * 20).IN_PROGRESS) {
        seedStarted(userId, show, Date.now() - show * 60_000);
      }
      await seedRollups(userId);
    }
    // Their own views have stored the series' facts (shared by every member)
    const started = [
      ...new Set(
        Array.from(
          { length: 10 },
          (_, index) => big(index * 20).IN_PROGRESS,
        ).flat(),
      ),
    ];
    for (let from = 0; from < started.length; from += 100) {
      await getSeriesFacts(started.slice(from, from + 100));
    }
    const { report, result } = await measureReads(() =>
      request('/me/circle/people', { as: ME }),
    );
    expect(result.status).toBe(200);
    console.info('circle reads, 8 + 2 people', JSON.stringify(report));
    expect(report.commands.QueryCommand).toBe(2 + 2 + 10 * 3);
    expect(report.rru.Watched ?? 0).toBe(0);
    // the libraries (about 150) plus each person's 60 In progress series:
    // summaries (about 300) and facts (300); a heavy Circle reads under
    // 1,000 RRU, a fraction of a cent
    expect(report.totalRru).toBeLessThanOrEqual(800);
  });
});
