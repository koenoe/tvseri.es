import { QueryCommand } from '@aws-sdk/client-dynamodb';
import { describe, expect, it, vi } from 'vitest';

import { claim } from '@/lib/db/cache/singleFlight';
import { setStatsCache } from '@/lib/stats/cache';

import { db } from './db';
import { request } from './request';
import { seedUser, USER_ID } from './seed';
import { seedStatsWatched } from './statsWatched';

vi.mock('@tvseri.es/utils', async (original) => ({
  ...(await original<typeof import('@tvseri.es/utils')>()),
  sleep: async () => {},
}));

/**
 * A Stats page with nothing cached asks for its ten year sections and the
 * summary at once, each its own Lambda: the first to claim the year reads it
 * once and stores every filled section; the others wait for theirs. Before,
 * each read the whole year itself.
 */

const SEGMENTS = [
  'weekly',
  'genres',
  'providers',
  'countries',
  'watched-series',
  'shows',
  'finished',
  'daily',
  'when',
  'new-or-back',
] as const;

/** Reads of a year of the user's dated watches (Watched's gsi2) */
const yearReads = () =>
  db.calls.filter(
    (command) =>
      command instanceof QueryCommand &&
      command.input.TableName === 'Watched' &&
      command.input.IndexName === 'gsi2',
  ).length;

/** Another Lambda filling the year (the user's zone: no country, London) */
const FILL_KEY = `stats-fill:v1:${USER_ID}:2025:Europe/London`;

const get = async (path: string) => {
  const response = await request(`/user/${USER_ID}/stats/2025/${path}`);
  expect(response.status).toBe(200);
  return response.json();
};

const seed = () => {
  seedUser();
  seedStatsWatched([
    { at: '2025-01-06T20:00:00Z', episode: 1, seriesId: 1 },
    { at: '2025-03-13T20:00:00Z', episode: 2, seriesId: 1 },
    { at: '2025-06-02T20:00:00Z', seriesId: 2 },
  ]);
};

describe('a Stats page with nothing cached', () => {
  it('reads the year once for the filled sections', async () => {
    seed();
    db.calls.length = 0;
    const first = await get('weekly');
    for (const segment of SEGMENTS.slice(1)) {
      await get(segment);
    }
    await get('summary');
    // The fill once; `daily` and the summary's this year and last on their own
    expect(yearReads()).toBe(4);
    expect(first).toHaveLength(53);
  });

  // History's This week reads `daily` alone, the years list each year's
  // summary: neither computes a whole year
  it('computes daily and the summary alone', async () => {
    seed();
    await get('daily');
    await get('summary');
    const stored = db
      .dump('Cache')
      .map((item) => String(item.pk))
      .filter((pk) => pk.startsWith('CACHE#stats:'));
    expect(stored).toHaveLength(3);
    expect(
      db.dump('Cache').some((item) => String(item.pk).includes('stats-fill')),
    ).toBe(false);
  });

  // A section missing again later (a mark cleared it) mustn't wait out a
  // claim whose fill is long done
  it('lets go of the year once the fill is done', async () => {
    seed();
    await get('weekly');
    expect(
      db.dump('Cache').some((item) => String(item.pk).includes('stats-fill')),
    ).toBe(false);
    db.table('Cache').delete({
      pk: `CACHE#stats:${USER_ID}:2025:genres`,
    });
    db.calls.length = 0;
    await get('genres');
    // The fill again, no look for another Lambda's
    expect(yearReads()).toBe(1);
    // The route's one look at its section and the fill's write: no waiting
    expect(
      db.calls.filter((command) =>
        JSON.stringify(command.input).includes(':2025:genres'),
      ),
    ).toHaveLength(2);
  });

  it('answers the same sections as when each is computed alone', async () => {
    seed();
    const together = Object.fromEntries(
      await Promise.all(
        SEGMENTS.map(async (segment) => [segment, await get(segment)]),
      ),
    );
    for (const segment of SEGMENTS) {
      db.reset();
      seed();
      // Another Lambda holds the year and never stores: computed alone
      await claim(FILL_KEY, 30);
      expect({ segment, value: await get(segment) }).toEqual({
        segment,
        value: together[segment],
      });
    }
  });

  it('waits for the Lambda filling the year instead of reading it again', async () => {
    seed();
    await claim(FILL_KEY, 30);
    const filled = Array.from({ length: 53 }, (_, index) => ({
      episodes: index,
      runtimeHours: 0,
      totalRuntime: 0,
      week: index + 1,
    }));
    let polls = 0;
    const send = db.send.bind(db);
    vi.spyOn(db, 'send').mockImplementation(async (command) => {
      // The filler stores the section after the waiter's second look
      if (command.constructor.name === 'GetItemCommand' && ++polls === 3) {
        await setStatsCache(USER_ID, 2025, 'weekly', filled);
      }
      return send(command);
    });
    db.calls.length = 0;
    expect(await get('weekly')).toEqual(filled);
    expect(yearReads()).toBe(0);
  });
});
