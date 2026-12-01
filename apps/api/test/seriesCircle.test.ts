import { SeriesCircleSchema } from '@tvseri.es/schemas';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { db } from './db';
import { hiddenPref, personId as id, seedFollow } from './follows';
import { seedLibrary } from './library';
import { measureReads } from './readUnits';
import { request } from './request';
import { seedUser, USER_ID } from './seed';

const ME = USER_ID;
const SHOW = 7;

const person = (name: string) => seedUser({ id: id(name), username: name });

const seriesCircle = async (seriesId = SHOW) => {
  const response = await request(`/me/series/${seriesId}/circle`, { as: ME });
  expect(response.status).toBe(200);
  expect(response.headers.get('cache-control')).toBe('private, no-store');
  return v.parse(SeriesCircleSchema, await response.json()).people;
};

/** Five shows I share with each of them, so everyone has a level */
const SHARED = [1, 2, 3, 4, 5];

/**
 * I follow mara (the closest), tom, ines, olu, kai (hid the show) and
 * sam (doesn't have it)
 */
const setup = () => {
  seedUser({ id: ME, username: 'me' });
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
  db.seed('Lists', [hiddenPref(id('kai'), SHOW)]);
  ['mara', 'tom', 'ines', 'olu', 'kai', 'sam'].forEach((name, index) => {
    seedFollow(ME, id(name), 1000 + index);
  });
};

describe('GET /me/series/:id/circle', () => {
  it('is everyone you follow who has the show, closest match first, each with their strongest state', async () => {
    setup();
    const people = await seriesCircle();
    expect(people.map(({ username, state }) => [username, state])).toEqual([
      ['mara', 'loves'],
      ['tom', 'watching'],
      ['ines', 'finished'],
      ['olu', 'wants'],
    ]);
    expect(people[0]).toEqual({
      id: id('mara'),
      // 5 both-favourite × 3 = 15: low
      level: 'low',
      sharedCount: 5,
      state: 'loves',
      username: 'mara',
    });
  });

  it('leaves out a show someone hid from In progress', async () => {
    setup();
    const people = await seriesCircle();
    expect(people.some(({ username }) => username === 'kai')).toBe(false);
  });

  it('is empty when no one you follow has it, or you follow no one', async () => {
    setup();
    expect(await seriesCircle(999)).toEqual([]);
    seedUser({ id: id('alone'), username: 'alone' });
    const response = await request(`/me/series/${SHOW}/circle`, {
      as: id('alone'),
    });
    expect(await response.json()).toEqual({ people: [] });
  });

  it('is signed-in only', async () => {
    setup();
    expect((await request(`/me/series/${SHOW}/circle`)).status).toBe(401);
  });

  it('sees a change to someone’s lists at once', async () => {
    setup();
    await seriesCircle();
    seedLibrary(id('sam'), { FAVORITES: [SHOW] });
    const people = await seriesCircle();
    expect(people.find(({ username }) => username === 'sam')?.state).toBe(
      'loves',
    );
  });

  it('is one BatchGetItem on the Lists table once the snapshot is stored (measured)', async () => {
    setup();
    await seriesCircle();
    const { report } = await measureReads(() => seriesCircle());
    console.info('series circle reads per view', JSON.stringify(report));
    // the session's user and the snapshot, then the people's items
    expect(report.commands).toEqual({
      BatchGetItemCommand: 1,
      GetItemCommand: 2,
    });
    expect(report.rru.Lists).toBeLessThanOrEqual(50);
  });

  it('reads 20 people in one BatchGetItem', async () => {
    seedUser({ id: ME, username: 'me' });
    seedLibrary(ME, { WATCHED: SHARED });
    for (let index = 0; index < 25; index++) {
      const name = `p${String(index).padStart(2, '0')}`;
      person(name);
      seedLibrary(id(name), { WATCHED: [SHOW] });
      seedFollow(ME, id(name), 1000 + index);
    }
    await seriesCircle();
    const { report, result } = await measureReads(() => seriesCircle());
    expect(result).toHaveLength(20);
    expect(report.commands.BatchGetItemCommand).toBe(1);
  });
});
