import { fakeKms } from '@tvseri.es/utils/fakeKms';

import { encryptSecret } from '@tvseri.es/utils/sealedSecret';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  type ConnectionSyncMessage,
  queueSync,
} from '@/lib/connections/request';
import { getConnection, saveConnection } from '@/lib/db/connections';
import { db, sqsMessages } from './db';
import { BEARER, type FakeHbo, fakeHbo } from './fakeHbo';
import { fakeFetch, onTmdb } from './fakeHttp';
import { fakeShow } from './fixtures/tmdb';
import { listItem } from './library';
import { request } from './request';
import { seedUser, USER_ID } from './seed';
import { runSync } from './syncStep';

vi.mock('@tvseri.es/utils', async (original) => ({
  ...(await original<typeof import('@tvseri.es/utils')>()),
  sleep: async () => {},
}));
vi.mock('@/lib/connections/pace', () => ({
  createPacer: () => async () => {},
  humanPauseMs: () => 0,
}));

/**
 * The HBO Max sync through the shared sync loop: the first step lists the
 * market and hands over, the next reads and writes. An import's shared
 * timestamp is written as "I don't remember".
 */

const QUEUE = 'https://sqs.test/connection-sync';
const LISTED = Date.parse('2025-10-25T23:00:00Z');
// A fixed day for the whole file: the member's weekly full sweep falls on a
// night hashed from their id, and a play dated from the real clock lands on
// either side of the pinned nights, so running on some days failed
const NOW = Date.UTC(2026, 11, 4, 9);
const WATCHED = NOW - 2 * 86_400_000;
const IMPORT = '2022-09-02T22:55:43.734Z';

let hbo: FakeHbo;

const episode = (id: string, number: number) => ({
  episodeNumber: number,
  firstAvailable: LISTED,
  id,
  name: `Episode ${number}`,
  seasonNumber: 1,
  showId: 'show-one',
  videoType: 'EPISODE' as const,
});

const queued = () =>
  sqsMessages
    .filter((message) => message.queueUrl === QUEUE)
    .map((message) => message.body as ConnectionSyncMessage);

/** Runs the queued run step by step, as the queue's continuations would */
const runToEnd = async () => {
  const message = queued().at(-1);
  if (!message) {
    throw new Error('nothing queued');
  }
  const outcomes: unknown[] = [];
  for (let step = 0; step < 20; step++) {
    const outcome = await runSync(message, () => true, {
      pause: async () => {},
    });
    outcomes.push(outcome);
    if (outcome !== 'continue') {
      return outcomes;
    }
  }
  throw new Error('never ended');
};

beforeEach(async () => {
  hbo = fakeHbo();
  hbo.state.shows.set('show-one', 'Show One');
  hbo.state.videos.push(episode('ep-1', 1), episode('ep-2', 2));
  for (let n = 3; n <= 7; n++) {
    hbo.state.videos.push(episode(`ep-${n}`, n));
  }
  hbo.state.markers.set('ep-1', {
    created: new Date(WATCHED).toISOString(),
    position: 3300,
    runtime: 3360,
  });
  // Five titles sharing one timestamp to the millisecond: an import
  for (let n = 2; n <= 6; n++) {
    hbo.state.markers.set(`ep-${n}`, {
      created: IMPORT,
      position: 3300,
      runtime: 3360,
    });
  }
  vi.stubGlobal('fetch', (input: string | URL | Request, init?: RequestInit) =>
    new URL(String(input)).hostname.endsWith('.hbomax.com')
      ? hbo.fetch(input, init)
      : fakeFetch(input, init),
  );
  fakeKms();
  seedUser();
  fakeShow({
    id: 1,
    name: 'Show One',
    seasons: [{ airDate: '2020-01-01', episodes: 7 }],
  });
  onTmdb(
    '/search/tv',
    { results: [{ id: 1, name: 'Show One', poster_path: '/1.jpg' }] },
    { query: { query: 'show one' } },
  );
  await saveConnection({
    createdAt: Date.now(),
    lastSyncedAt: null,
    latestEpisodeTitle: null,
    latestTitle: null,
    latestWatchedAt: null,
    profileId: 'profile-alex',
    profileName: 'Alex',
    secret: await encryptSecret(USER_ID, 'hbomax', BEARER),
    service: 'hbomax',
    status: 'ok',
    total: null,
    userAgent: null,
    userId: USER_ID,
    via: 'extension',
  });
});

/**
 * The card reads the plays on the dated index from the newest play the
 * runs read down (routes/me/connections.ts): none may be newer
 */
const expectDatedMarksWithinThrough = async () => {
  const connection = await getConnection(USER_ID, 'hbomax', true);
  const through = Math.max(
    connection?.latestPlay ?? 0,
    connection?.syncedThrough ?? 0,
    connection?.sync?.latestPlay ?? 0,
    connection?.sync?.newest ?? 0,
  );
  const dated = db
    .dump('Watched')
    .filter(
      (item) => item.gsi2sk !== undefined && item.source === 'hbomax-sync',
    );
  expect(dated.length).toBeGreaterThan(0);
  for (const item of dated) {
    expect(Number(item.watchedAt)).toBeLessThanOrEqual(through);
  }
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
});

describe('the HBO Max sync', () => {
  it('lists the market in one step, then writes the plays with their dates', async () => {
    const sync = await request('/me/connections/hbomax/sync', {
      as: USER_ID,
      method: 'POST',
    });
    expect(sync.status).toBe(202);
    const outcomes = await runToEnd();
    expect(outcomes[0]).toBe('continue');
    expect(outcomes.at(-1)).toBe('done');

    const watched = db.dump('Watched') as Array<
      Readonly<{
        dateUnknown?: boolean;
        episodeNumber: number;
        source?: string;
        watchedAt: number;
      }>
    >;
    const byEpisode = new Map(
      watched.map((item) => [item.episodeNumber, item]),
    );
    expect(byEpisode.get(1)).toMatchObject({
      source: 'hbomax-sync',
      watchedAt: WATCHED,
    });
    expect(byEpisode.get(1)?.dateUnknown).toBeUndefined();
    // The import's plays: written, without a date
    // Off the dated index, so the card's `gsi2sk <= :through` never needs their sync-time date
    for (const number of [2, 3, 4, 5, 6]) {
      expect(byEpisode.get(number)).toMatchObject({ dateUnknown: true });
      expect(byEpisode.get(number)).not.toHaveProperty('gsi2sk');
    }
    expect(byEpisode.has(7)).toBe(false);
    expect((await getConnection(USER_ID, 'hbomax'))?.sync?.state).toBe('ok');
    await expectDatedMarksWithinThrough();
  });

  it('stops on another profile than the linked one', async () => {
    hbo.state.selectedProfileId = 'profile-beth';
    await request('/me/connections/hbomax/sync', {
      as: USER_ID,
      method: 'POST',
    });
    expect(await runToEnd()).toEqual(['failed']);
    expect((await getConnection(USER_ID, 'hbomax'))?.sync).toMatchObject({
      error: 'profile-changed',
    });
  });
});

describe('the HBO Max nights', () => {
  const DAY = 86_400_000;
  const HOUR = DAY / 24;
  let night0: number;

  const twoEpisode = (n: number) => ({
    ...episode(`two-${n}`, n),
    showId: 'show-two',
  });

  /** The nightly cron's run for the member, `nights` after the first sync */
  const nightly = async (nights: number) => {
    vi.setSystemTime(night0 + nights * DAY);
    const connection = await getConnection(USER_ID, 'hbomax', true);
    if (!connection) {
      throw new Error('not linked');
    }
    await queueSync(USER_ID, 'hbomax', connection, { nightly: true });
    expect((await runToEnd()).at(-1)).toBe('done');
    return (await getConnection(USER_ID, 'hbomax'))?.sync;
  };

  const writtenOfShowTwo = () =>
    (db.dump('Watched') as Array<Readonly<{ seriesId: number }>>).filter(
      ({ seriesId }) => seriesId === 2,
    ).length;

  beforeEach(async () => {
    night0 = NOW;
    hbo.state.shows.set('show-two', 'Show Two');
    for (let n = 1; n <= 3; n++) {
      hbo.state.videos.push(twoEpisode(n));
    }
    fakeShow({
      id: 2,
      name: 'Show Two',
      seasons: [{ airDate: '2021-01-01', episodes: 3 }],
    });
    onTmdb(
      '/search/tv',
      { results: [{ id: 2, name: 'Show Two', poster_path: '/2.jpg' }] },
      { query: { query: 'show two' } },
    );
    await request('/me/connections/hbomax/sync', {
      as: USER_ID,
      method: 'POST',
    });
    expect((await runToEnd()).at(-1)).toBe('done');
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('remembers the shows the first sync found plays of', async () => {
    expect((await getConnection(USER_ID, 'hbomax'))?.sync).toMatchObject({
      full: true,
      lastFullSweepAt: night0,
      shows: [{ at: WATCHED, id: 'show-one' }],
    });
  });

  it('asks a night about its own shows only, and writes what they played', async () => {
    hbo.state.markers.set('ep-7', {
      created: new Date(night0 + 20 * HOUR).toISOString(),
      position: 3300,
      runtime: 3360,
    });
    const sync = await nightly(1);
    expect(sync?.full).toBe(false);
    const written = db.dump('Watched') as Array<
      Readonly<{ episodeNumber: number; seriesId: number }>
    >;
    expect(
      written.some(
        ({ episodeNumber, seriesId }) => seriesId === 1 && episodeNumber === 7,
      ),
    ).toBe(true);
    await expectDatedMarksWithinThrough();
  });

  // A show on the member's tvseri.es watchlist: asked about every night
  it('writes a show from the watchlist binged in one day the next night', async () => {
    db.seed('Lists', [
      { ...listItem(USER_ID, 'WATCHLIST', 2), title: 'Show Two' },
    ]);
    for (let n = 1; n <= 3; n++) {
      hbo.state.markers.set(`two-${n}`, {
        created: new Date(night0 + 18 * HOUR + n * HOUR).toISOString(),
        position: 3300,
        runtime: 3360,
      });
    }
    const sync = await nightly(1);
    expect(sync?.full).toBe(false);
    expect(writtenOfShowTwo()).toBe(3);
  });

  // The documented lag: a show started and finished between two nights is
  // on no rail by the next, so the member's weekly night writes it, though
  // the nights between moved the last synced watch past it
  it('writes a show finished in one night on the weekly full sweep', async () => {
    for (let n = 1; n <= 3; n++) {
      hbo.state.markers.set(`two-${n}`, {
        created: new Date(night0 + 18 * HOUR + n * HOUR).toISOString(),
        position: 3300,
        runtime: 3360,
      });
    }
    let full = -1;
    for (let night = 1; night <= 8; night++) {
      // Something newer each night moves the last synced watch on
      hbo.state.markers.set('ep-7', {
        created: new Date(night0 + night * DAY - HOUR).toISOString(),
        position: 3300,
        runtime: 3360,
      });
      const sync = await nightly(night);
      if (sync?.full) {
        full = night;
        break;
      }
      expect(writtenOfShowTwo()).toBe(0);
    }
    expect(full).toBeGreaterThan(0);
    expect(writtenOfShowTwo()).toBe(3);
    // Read again on every night since, and on the full one: written once
    const episodes = (
      db.dump('Watched') as Array<
        Readonly<{
          episodeNumber: number;
          seasonNumber: number;
          seriesId: number;
        }>
      >
    ).map(
      ({ episodeNumber, seasonNumber, seriesId }) =>
        `${seriesId}:${seasonNumber}:${episodeNumber}`,
    );
    expect(new Set(episodes).size).toBe(episodes.length);
    expect(
      (await getConnection(USER_ID, 'hbomax'))?.sync?.shows,
    ).toContainEqual({ at: night0 + 21 * HOUR, id: 'show-two' });
  });
});
