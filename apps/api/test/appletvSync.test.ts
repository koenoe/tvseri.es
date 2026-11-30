import { beforeEach, describe, expect, it, vi } from 'vitest';

import { encryptSecret } from '@/lib/connections/crypto';
import { NO_PROFILE } from '@/lib/connections/reader';
import type { ConnectionSyncMessage } from '@/lib/connections/request';
import { runSync } from '@/lib/connections/sync';
import { getConnection, saveConnection } from '@/lib/db/connections';

import { db, sqsMessages } from './db';
import {
  addEpisodes,
  fakeFetch as appleFetch,
  episodeOf,
  FAKE_MEMBER_TOKEN,
  type FakeApple,
  fakeApple,
  played,
} from './fakeApple';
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
 * The Apple TV+ sync through the shared sync loop: the Recently Watched
 * shelf dates its finished plays, then the show's own episodes give the
 * older ones. A play left unfinished is never written.
 */

const QUEUE = 'https://sqs.test/connection-sync';
const DAY = 86_400_000;
const WATCHED = Date.now() - 2 * DAY;
const SHOW = { id: 'umc.cmc.showone', title: 'Show One' };

let apple: FakeApple;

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

const syncNow = () =>
  request('/me/connections/appletv/sync', { as: USER_ID, method: 'POST' });

beforeEach(async () => {
  apple = fakeApple();
  addEpisodes(apple, [
    episodeOf('one-1-3', SHOW, 1, 3, played(WATCHED)),
    // Started, never finished
    episodeOf('one-1-2', SHOW, 1, 2, played(WATCHED - DAY, { isDone: false })),
    // Older than the shelf: only the show's own episodes hold it
    episodeOf('one-1-1', SHOW, 1, 1, played(WATCHED - 100 * DAY)),
  ]);
  apple.shelf = ['one-1-3', 'one-1-2'];
  const ownFetch = appleFetch(apple);
  vi.stubGlobal('fetch', (input: string | URL | Request, init?: RequestInit) =>
    new URL(String(input)).hostname.endsWith('.apple.com')
      ? ownFetch(String(input), init)
      : fakeFetch(input, init),
  );
  fakeKms();
  seedUser();
  fakeShow({
    id: 1,
    name: 'Show One',
    seasons: [{ airDate: '2020-01-01', episodes: 3 }],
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
    profileId: NO_PROFILE,
    profileName: null,
    secret: await encryptSecret(USER_ID, 'appletv', FAKE_MEMBER_TOKEN),
    service: 'appletv',
    status: 'ok',
    total: null,
    userAgent: null,
    userId: USER_ID,
    via: 'extension',
  });
});

describe('the Apple TV+ sync', () => {
  it('writes the finished plays, the shelf’s and the older ones, with their dates', async () => {
    const sync = await request('/me/connections/appletv/sync', {
      as: USER_ID,
      body: { since: null },
      method: 'POST',
    });
    expect(sync.status).toBe(202);
    expect((await runToEnd()).at(-1)).toBe('done');

    const watched = db.dump('Watched') as Array<
      Readonly<{ episodeNumber: number; source?: string; watchedAt: number }>
    >;
    const byEpisode = new Map(
      watched.map((item) => [item.episodeNumber, item]),
    );
    expect(byEpisode.get(3)).toMatchObject({
      source: 'appletv-sync',
      watchedAt: WATCHED,
    });
    expect(byEpisode.get(1)).toMatchObject({
      source: 'appletv-sync',
      watchedAt: WATCHED - 100 * DAY,
    });
    expect(byEpisode.has(2)).toBe(false);
    expect((await getConnection(USER_ID, 'appletv'))?.sync?.state).toBe('ok');
  });

  it('is signed out when Apple refuses the token', async () => {
    apple.token = 'another-token';
    await syncNow();
    expect(await runToEnd()).toEqual(['failed']);
    const connection = await getConnection(USER_ID, 'appletv');
    expect(connection?.status).toBe('signed-out');
    expect(connection?.sync).toMatchObject({ error: 'signed-out' });
  });
});
