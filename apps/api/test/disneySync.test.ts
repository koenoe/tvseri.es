import { beforeEach, describe, expect, it, vi } from 'vitest';

import { decryptSecret, encryptSecret } from '@/lib/connections/crypto';
import type { ConnectionSyncMessage } from '@/lib/connections/request';
import { runSync } from '@/lib/connections/sync';
import { getConnection, saveConnection } from '@/lib/db/connections';

import { db, sqsMessages } from './db';
import { type FakeDisney, fakeDisney, REFRESH_TOKEN } from './fakeDisney';
import { fakeFetch, onTmdb } from './fakeHttp';
import { fakeKms } from './fakeKms';
import { fakeShow } from './fixtures/tmdb';
import { request } from './request';
import { seedUser, USER_ID } from './seed';

vi.mock('@tvseri.es/utils', async (original) => ({
  ...(await original<typeof import('@tvseri.es/utils')>()),
  sleep: async () => {},
}));
vi.mock('@/lib/connections/pace', () => ({
  createPacer: () => async () => {},
  humanPauseMs: () => 0,
}));

/**
 * The Disney+ sync through the shared sync loop: the first step lists the
 * market's catalogue and hands over, the next reads and writes. Every step
 * refreshes, and the loop stores the newest refresh token each time.
 */

const QUEUE = 'https://sqs.test/connection-sync';
const MINUTE = 60_000;
const WATCHED = Date.now() - 2 * 86_400_000;

let disney: FakeDisney;

const queued = () =>
  sqsMessages
    .filter((message) => message.queueUrl === QUEUE)
    .map((message) => message.body as ConnectionSyncMessage);

/** Runs the queued run step by step, as the queue's continuations would */
const runToEnd = async () => {
  const message = queued()[0];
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

const iso = (at: number) => new Date(at).toISOString();

beforeEach(async () => {
  disney = fakeDisney();
  disney.seedNavigation();
  const show = disney.addSeries('series-one', 'Show One', [4]);
  const [first, second, third, fourth] = show.seasons[0]?.episodes ?? [];
  disney.play(first?.pid ?? '', {
    percent: 100,
    playhead: 0,
    secondsRemaining: 0,
    timestamp: iso(WATCHED),
  });
  // Left at the floor by the rollover, back to back
  disney.play(second?.pid ?? '', {
    percent: 3,
    playhead: 0,
    secondsRemaining: 0,
    timestamp: iso(WATCHED + 25 * MINUTE),
  });
  disney.play(third?.pid ?? '', {
    percent: 3,
    playhead: 0,
    secondsRemaining: 0,
    timestamp: iso(WATCHED + 50 * MINUTE),
  });
  // Started days later and left: a suggestion at most, never written
  disney.play(fourth?.pid ?? '', {
    percent: 20,
    playhead: 300,
    secondsRemaining: 1200,
    timestamp: iso(WATCHED + 5 * 1440 * MINUTE),
  });
  vi.stubGlobal('fetch', (input: string | URL | Request, init?: RequestInit) =>
    new URL(String(input)).hostname === 'disney.api.edge.bamgrid.com'
      ? disney.fetch(input, init)
      : fakeFetch(input, init),
  );
  fakeKms();
  seedUser();
  fakeShow({
    id: 1,
    name: 'Show One',
    seasons: [{ airDate: '2020-01-01', episodes: 4 }],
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
    profileId: 'profile-koen',
    profileName: 'Koen',
    secret: await encryptSecret(USER_ID, 'disney', REFRESH_TOKEN),
    service: 'disney',
    status: 'ok',
    total: null,
    userAgent: null,
    userId: USER_ID,
    via: 'extension',
  });
});

describe('the Disney+ sync', () => {
  it('lists the market in one step, then writes the plays with their dates', async () => {
    const sync = await request('/me/connections/disney/sync', {
      as: USER_ID,
      method: 'POST',
    });
    expect(sync.status).toBe(202);
    const outcomes = await runToEnd();
    expect(outcomes[0]).toBe('continue');
    expect(outcomes.at(-1)).toBe('done');

    const watched = db.dump('Watched') as Array<
      Readonly<{ episodeNumber: number; source?: string; watchedAt: number }>
    >;
    const byEpisode = new Map(
      watched.map((item) => [item.episodeNumber, item]),
    );
    expect(byEpisode.get(1)).toMatchObject({
      source: 'disney-sync',
      watchedAt: WATCHED,
    });
    expect(byEpisode.get(2)?.watchedAt).toBe(WATCHED + 25 * MINUTE);
    expect(byEpisode.get(3)?.watchedAt).toBe(WATCHED + 50 * MINUTE);
    expect(byEpisode.has(4)).toBe(false);
    expect((await getConnection(USER_ID, 'disney'))?.sync?.state).toBe('ok');
  });

  it('stores the newest refresh token after every step', async () => {
    await request('/me/connections/disney/sync', {
      as: USER_ID,
      method: 'POST',
    });
    await runToEnd();
    const connection = await getConnection(USER_ID, 'disney');
    expect(disney.state.issued).toBeGreaterThan(1);
    expect(
      await decryptSecret(USER_ID, 'disney', connection?.secret ?? ''),
    ).toBe(`fake-refresh-${disney.state.issued}`);
  });

  it('stops as signed out when Disney+ refuses the refresh token', async () => {
    disney.state.refreshTokens.clear();
    await request('/me/connections/disney/sync', {
      as: USER_ID,
      method: 'POST',
    });
    expect(await runToEnd()).toEqual(['failed']);
    expect((await getConnection(USER_ID, 'disney'))?.sync).toMatchObject({
      error: 'signed-out',
    });
  });
});
