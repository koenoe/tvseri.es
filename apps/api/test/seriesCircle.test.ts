import { SeriesCircleSchema } from '@tvseri.es/schemas';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { userPk } from '@/lib/db/list/keys';
import { db } from './db';
import { fakeShow } from './fixtures/tmdb';
import {
  personId as id,
  seedFollow,
  stoppedPref,
  unplacedStopPref,
} from './follows';
import { seedLibrary, seedWatched } from './library';
import { measureReads } from './readUnits';
import { request } from './request';
import { seedUser, USER_ID } from './seed';

const ME = USER_ID;
const SHOW = 7;

const person = (name: string) => seedUser({ id: id(name), username: name });

const read = async (seriesId = SHOW) => {
  const response = await request(`/me/series/${seriesId}/circle`, { as: ME });
  expect(response.status).toBe(200);
  expect(response.headers.get('cache-control')).toBe('private, no-store');
  return v.parse(SeriesCircleSchema, await response.json());
};

/** The snapshot is built off the page's path, by the hint's read */
const warm = async (as = ME) => {
  expect((await request('/me/circle-ids', { as })).status).toBe(200);
};

const seriesCircle = async (seriesId = SHOW) => {
  const circle = await read(seriesId);
  if (!('people' in circle)) {
    throw new Error('the circle was unavailable');
  }
  return circle.people;
};

/** Five shows I share with each of them, so everyone has a level */
const SHARED = [1, 2, 3, 4, 5];

/**
 * I follow mara (the closest), tom, ines, olu, kai (stopped the show) and
 * sam (doesn't have it)
 */
const setup = async () => {
  seedUser({ id: ME, username: 'me' });
  fakeShow({
    id: SHOW,
    seasons: [
      { airDate: '2020-01-01', episodes: 8 },
      { airDate: '2021-01-01', episodes: 10 },
    ],
  });
  seedLibrary(ME, { FAVORITES: SHARED, WATCHED: SHARED });
  for (const name of ['mara', 'tom', 'ines', 'olu', 'kai', 'sam']) {
    person(name);
  }
  seedLibrary(id('mara'), {
    FAVORITES: [...SHARED, SHOW],
    IN_PROGRESS: [SHOW],
    WATCHED: SHARED,
  });
  seedLibrary(id('tom'), {
    FAVORITES: [1, 2],
    IN_PROGRESS: [SHOW],
    WATCHED: [...SHARED, SHOW],
  });
  seedLibrary(id('ines'), { WATCHED: [...SHARED, SHOW], WATCHLIST: [SHOW] });
  seedLibrary(id('olu'), { WATCHED: SHARED, WATCHLIST: [SHOW] });
  seedLibrary(id('kai'), { IN_PROGRESS: [SHOW], WATCHED: SHARED });
  seedLibrary(id('sam'), { WATCHED: SHARED });
  db.seed('Lists', [stoppedPref(id('kai'), SHOW, 'S01E08')]);
  ['mara', 'tom', 'ines', 'olu', 'kai', 'sam'].forEach((name, index) => {
    seedFollow(ME, id(name), 1000 + index);
  });
  await warm();
};

describe('GET /me/series/:id/circle', () => {
  it('is everyone you follow who has the show, closest match first, each with their strongest state', async () => {
    await setup();
    const people = await seriesCircle();
    expect(people.map(({ username, state }) => [username, state])).toEqual([
      ['mara', 'favourite'],
      ['tom', 'watching'],
      ['ines', 'finished'],
      ['kai', 'stopped'],
      ['olu', 'wants'],
    ]);
    expect(people[0]).toEqual({
      id: id('mara'),
      // 5 both-favourite × 3 = 15: low
      level: 'low',
      sharedCount: 5,
      state: 'favourite',
      username: 'mara',
    });
  });

  it('names a stop with its season: after S1 at its last episode, in S2 mid-season', async () => {
    await setup();
    const kai = async () =>
      (await seriesCircle()).find(({ username }) => username === 'kai');
    expect(await kai()).toMatchObject({
      state: 'stopped',
      stopped: { after: true, season: 1 },
    });
    db.seed('Lists', [stoppedPref(id('kai'), SHOW, 'S02E03')]);
    expect((await kai())?.stopped).toEqual({ after: false, season: 2 });
  });

  it('names someone caught up on a running series up to date, and a snooze still watching', async () => {
    await setup();
    seedLibrary(id('olu'), { UP_TO_DATE: [SHOW] });
    db.seed('Lists', [
      {
        paused: 'snooze',
        pausedAt: Date.now() - 1000,
        pk: userPk(id('tom')),
        seriesId: SHOW,
        sk: `PREF#SERIES#${SHOW}`,
        snoozedUntil: Date.now() + 86_400_000,
      },
    ]);
    const people = await seriesCircle();
    const stateOf = (name: string) =>
      people.find(({ username }) => username === name)?.state;
    expect(stateOf('olu')).toBe('up-to-date');
    expect(stateOf('tom')).toBe('watching');
  });

  it('a heart wins over a stop; a stop over the finish it caught up to', async () => {
    await setup();
    db.seed('Lists', [
      stoppedPref(id('mara'), SHOW, 'S01E02'),
      stoppedPref(id('ines'), SHOW, 'S02E10'),
    ]);
    const people = await seriesCircle();
    const stateOf = (name: string) =>
      people.find(({ username }) => username === name)?.state;
    expect(stateOf('mara')).toBe('favourite');
    expect(stateOf('ines')).toBe('stopped');
    expect(
      people.find(({ username }) => username === 'mara'),
    ).not.toHaveProperty('stopped');
  });

  it('places a stop with no place stored by its last watch', async () => {
    await setup();
    db.seed('Lists', [unplacedStopPref(id('kai'), SHOW)]);
    seedWatched(id('kai'), SHOW, [
      [1, 1],
      [1, 2],
    ]);
    expect(
      (await seriesCircle()).find(({ username }) => username === 'kai'),
    ).toMatchObject({ state: 'stopped', stopped: { after: false, season: 1 } });
  });

  it('is empty when no one you follow has it, or you follow no one', async () => {
    await setup();
    expect(await seriesCircle(999)).toEqual([]);
    seedUser({ id: id('alone'), username: 'alone' });
    await warm(id('alone'));
    const response = await request(`/me/series/${SHOW}/circle`, {
      as: id('alone'),
    });
    expect(await response.json()).toEqual({ people: [] });
  });

  it('is signed-in only', async () => {
    await setup();
    expect((await request(`/me/series/${SHOW}/circle`)).status).toBe(401);
  });

  it('sees a change to someone’s lists at once', async () => {
    await setup();
    await seriesCircle();
    seedLibrary(id('sam'), { FAVORITES: [SHOW] });
    const people = await seriesCircle();
    expect(people.find(({ username }) => username === 'sam')?.state).toBe(
      'favourite',
    );
  });

  it('names people as they are now: a new username at once, someone deleting their account gone at once', async () => {
    await setup();
    await seriesCircle();
    seedUser({ id: id('tom'), username: 'thomas' });
    seedUser({ deletionRequestedAt: 1, id: id('ines'), username: 'ines' });
    const people = await seriesCircle();
    expect(people.map(({ username }) => username)).toEqual([
      'mara',
      'thomas',
      'kai',
      'olu',
    ]);
  });

  it('a stale snapshot is served as it is: the page never builds or refreshes it', async () => {
    await setup();
    // stale: past its freshness, still stored
    const [stored] = db
      .dump('Cache')
      .filter((row) => String(row.pk).startsWith('CACHE#circle-snapshot:'));
    const value = JSON.parse(String(stored?.value));
    db.seed('Cache', [
      { ...stored, value: JSON.stringify({ ...value, freshUntil: 0 }) },
    ]);
    const writes = db.calls.length;
    const { report, result } = await measureReads(() => seriesCircle());
    expect(result.map(({ username }) => username)).toEqual([
      'mara',
      'tom',
      'ines',
      'kai',
      'olu',
    ]);
    // no library reads, and nothing of the snapshot written (no refresh
    // claim); the show's facts are its own
    expect(report.commands.QueryCommand).toBeUndefined();
    const written = db.calls
      .slice(writes)
      .filter((command) => command.constructor.name === 'PutItemCommand')
      .map((command) =>
        String(
          (command.input as { Item?: { pk?: { S?: string } } }).Item?.pk?.S,
        ),
      );
    expect(written.filter((pk) => pk.includes('circle'))).toEqual([]);
  });

  it('is unavailable before the snapshot exists, and never builds it on the page’s path', async () => {
    seedUser({ id: ME, username: 'me' });
    person('mara');
    seedLibrary(id('mara'), { FAVORITES: [SHOW] });
    seedFollow(ME, id('mara'), 1000);
    const { report, result } = await measureReads(() => read());
    expect(result).toEqual({ unavailable: true });
    // no follow list, no library, no list items: the session and the
    // snapshot's key
    expect(report.commands.QueryCommand).toBeUndefined();
    expect(report.commands.BatchGetItemCommand).toBeUndefined();
    expect(report.commands.GetItemCommand).toBe(2);
  });

  it('a follow clears it: unavailable until the hint’s read builds it again', async () => {
    await setup();
    person('newbie');
    seedLibrary(id('newbie'), { FAVORITES: [SHOW] });
    await request(`/user/${id('newbie')}/follow`, { as: ME, method: 'POST' });
    expect(await read()).toEqual({ unavailable: true });
    await warm();
    const names = (await seriesCircle()).map(({ username }) => username);
    expect(names).toContain('newbie');
  });

  it('is one BatchGetItem on the Lists table once the snapshot is stored (measured)', async () => {
    await setup();
    // nobody stopped it: no facts read for a stop's season
    db.seed('Lists', [
      { ...unplacedStopPref(id('kai'), SHOW), paused: 'keep' },
    ]);
    await seriesCircle();
    const { report } = await measureReads(() => seriesCircle());
    console.info('series circle reads per view', JSON.stringify(report));
    // the session's user and the snapshot, then the people's items and
    // their user records (names, deletion)
    expect(report.commands).toEqual({
      BatchGetItemCommand: 2,
      GetItemCommand: 2,
    });
    expect(report.rru.Lists).toBeLessThanOrEqual(50);
  });

  it('reads 20 people’s items in two BatchGetItems side by side', async () => {
    seedUser({ id: ME, username: 'me' });
    seedLibrary(ME, { WATCHED: SHARED });
    for (let index = 0; index < 25; index++) {
      const name = `p${String(index).padStart(2, '0')}`;
      person(name);
      seedLibrary(id(name), { WATCHED: [SHOW] });
      seedFollow(ME, id(name), 1000 + index);
    }
    await warm();
    const { report, result } = await measureReads(() => seriesCircle());
    expect(result).toHaveLength(20);
    // 120 list keys in two of 100 at most, 20 user records in a third
    expect(report.commands.BatchGetItemCommand).toBe(3);
  });

  it('reads at most 20 people, whatever a stored snapshot holds', async () => {
    await setup();
    const [stored] = db
      .dump('Cache')
      .filter((row) => String(row.pk).startsWith('CACHE#circle-snapshot:'));
    const value = JSON.parse(String(stored?.value));
    const many = Array.from({ length: 25 }, (_, index) => ({
      id: id(`x${index}`),
      level: null,
      sharedCount: 0,
    }));
    db.seed('Cache', [
      {
        ...stored,
        value: JSON.stringify({
          ...value,
          value: { ...value.value, people: many },
        }),
      },
    ]);
    const { report } = await measureReads(() => read());
    // 20 people's 120 list keys in two, their user records in a third (25
    // would take a third for the keys)
    expect(report.commands.BatchGetItemCommand).toBe(3);
  });
});
