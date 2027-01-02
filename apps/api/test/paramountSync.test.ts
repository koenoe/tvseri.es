import { fakeKms } from '@tvseri.es/utils/fakeKms';

import { encryptSecret } from '@tvseri.es/utils/sealedSecret';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { secretFromCookies } from '@/lib/connections/jar';
import {
  type ConnectionSyncMessage,
  queueSync,
} from '@/lib/connections/request';
import { getConnection, saveConnection } from '@/lib/db/connections';
import { db, sqsMessages } from './db';
import { fakeFetch, onTmdb } from './fakeHttp';
import {
  type FakeParamount,
  fakeParamount,
  MEMBER_ID,
  paramountJar,
} from './fakeParamount';
import { fakeShow } from './fixtures/tmdb';
import { request } from './request';
import { seedUser, USER_ID } from './seed';
import { runSync } from './syncStep';

vi.mock('@tvseri.es/utils', async (original) => ({
  ...(await original<typeof import('@tvseri.es/utils')>()),
  sleep: async () => {},
}));
vi.mock('@/lib/connections/pace', async (original) => ({
  ...(await original<typeof import('@/lib/connections/pace')>()),
  createPacer: () => async () => {},
  humanPauseMs: () => 0,
}));

const QUEUE = 'https://sqs.test/connection-sync';
const DAY = 86_400_000;
const WATCHED = Date.now() - 2 * DAY;

let paramount: FakeParamount;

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

const written = () =>
  new Map(
    (
      db.dump('Watched') as Array<
        Readonly<{ episodeNumber: number; source?: string; watchedAt: number }>
      >
    ).map((item) => [item.episodeNumber, item]),
  );

beforeEach(async () => {
  paramount = fakeParamount();
  paramount.addShow('show-one', 'Show One', 7);
  paramount.addShow('elsewhere', 'Elsewhere', 3);
  paramount.state.films.push('film-one');
  paramount.play('show-one-e1', 2700, WATCHED);
  paramount.play('show-one-e2', 2650, WATCHED + 60_000);
  // Stopped a third of the way: never written
  paramount.play('show-one-e3', 900, WATCHED + 120_000);
  vi.stubGlobal('fetch', (input: string | URL | Request, init?: RequestInit) =>
    new URL(String(input)).hostname === 'www.paramountplus.com'
      ? paramount.fetch(input, init)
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
    profileId: String(MEMBER_ID),
    profileName: 'Alex',
    secret: await encryptSecret(
      USER_ID,
      'paramount',
      secretFromCookies(paramountJar()),
    ),
    service: 'paramount',
    status: 'ok',
    total: null,
    userAgent: null,
    userId: USER_ID,
    via: 'extension',
  });
});

describe('the Paramount+ sync', () => {
  it('lists the market in one step, then writes the finished episodes with their dates', async () => {
    const sync = await request('/me/connections/paramount/sync', {
      as: USER_ID,
      method: 'POST',
    });
    expect(sync.status).toBe(202);
    const outcomes = await runToEnd();
    expect(outcomes[0]).toBe('continue');
    expect(outcomes.at(-1)).toBe('done');
    const byEpisode = written();
    expect(byEpisode.get(1)).toMatchObject({
      source: 'paramount-sync',
      watchedAt: WATCHED,
    });
    expect(byEpisode.get(2)).toMatchObject({ watchedAt: WATCHED + 60_000 });
    expect(byEpisode.has(3)).toBe(false);
    expect((await getConnection(USER_ID, 'paramount'))?.sync?.state).toBe('ok');
  });

  // A title guessed from the URL name is a guess: the member confirms it, never the sync
  it('keeps a play named only by its show’s URL for review, never writing it, even when it matches', async () => {
    paramount.state.shows = [];
    paramount.addShow('show_one', '', 3);
    paramount.state.records.clear();
    paramount.play('show_one-e1', 2700, WATCHED);
    await request('/me/connections/paramount/sync', {
      as: USER_ID,
      method: 'POST',
    });
    expect((await runToEnd()).at(-1)).toBe('done');
    const review = async () =>
      (await (
        await request('/me/connections/paramount/unresolved', { as: USER_ID })
      ).json()) as Readonly<{ items: ReadonlyArray<unknown> }>;
    expect((await review()).items).toEqual([
      expect.objectContaining({
        candidates: [expect.objectContaining({ id: 1 })],
        key: 'show_one-e1',
        kind: 'ambiguous',
        row: { episode: 1, season: 1, title: 'Show One' },
      }),
    ]);
    // The next run's re-check of the review list doesn't write it either
    const connection = await getConnection(USER_ID, 'paramount', true);
    if (!connection) {
      throw new Error('no connection');
    }
    await queueSync(USER_ID, 'paramount', connection, { nightly: true });
    expect((await runToEnd()).at(-1)).toBe('done');
    expect(written().size).toBe(0);
    expect((await review()).items).toHaveLength(1);
  });

  it('stops on another profile than the linked one', async () => {
    paramount.state.profile.userId = MEMBER_ID + 1;
    await request('/me/connections/paramount/sync', {
      as: USER_ID,
      method: 'POST',
    });
    expect(await runToEnd()).toEqual(['failed']);
    expect((await getConnection(USER_ID, 'paramount'))?.sync).toMatchObject({
      error: 'profile-changed',
    });
  });

  const syncNow = async () =>
    expect(
      (
        await request('/me/connections/paramount/sync', {
          as: USER_ID,
          method: 'POST',
        })
      ).status,
    ).toBe(202);

  // The alarm counts the log's error lines that say "run failed"
  const alarms = () =>
    vi
      .mocked(console.error)
      .mock.calls.map((call) => call.join(' '))
      .filter((line) => line.includes('run failed'));

  it('ends quietly without a subscription, and reads on once there is one', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    paramount.state.subscribed = false;
    await syncNow();
    expect((await runToEnd()).at(-1)).toBe('failed');
    const connection = await getConnection(USER_ID, 'paramount');
    expect(connection?.status).toBe('ok');
    expect(connection?.sync?.error).toBe('no-subscription');
    expect(alarms()).toEqual([]);
    expect(warn.mock.calls.map((call) => call.join(' '))).toContain(
      '[PARAMOUNT+ SYNC] /carousels/collections/…/loadmore redirected to /gb/collections/…/loadmore: no subscription',
    );

    paramount.state.subscribed = true;
    await syncNow();
    expect((await runToEnd()).at(-1)).toBe('done');
    expect(written().has(1)).toBe(true);
  });

  it('raises the alarm when a listing is redirected anywhere else, and says where', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    paramount.state.failNext.push({
      headers: { location: '/discover/all/?token=secret' },
      match: ({ pathname }) => pathname.includes('/loadmore/'),
      status: 302,
      text: '',
    });
    await syncNow();
    expect((await runToEnd()).at(-1)).toBe('failed');
    expect((await getConnection(USER_ID, 'paramount'))?.sync?.error).toBe(
      'changed',
    );
    expect(alarms()).toHaveLength(1);
    const lines = error.mock.calls.map((call) => call.join(' '));
    expect(lines).toContain(
      '[PARAMOUNT+ SYNC] /carousels/collections/…/loadmore redirected to /discover/all',
    );
    expect(lines.join(' ')).not.toContain('secret');
  });

  it('stops as signed out only on the service’s own word', async () => {
    paramount.state.session = 'signed-out-elsewhere';
    await request('/me/connections/paramount/sync', {
      as: USER_ID,
      method: 'POST',
    });
    expect(await runToEnd()).toEqual(['failed']);
    expect((await getConnection(USER_ID, 'paramount'))?.sync).toMatchObject({
      error: 'signed-out',
    });
  });

  it('reads everything again each night: an episode started and finished between nights is written', async () => {
    await request('/me/connections/paramount/sync', {
      as: USER_ID,
      method: 'POST',
    });
    await runToEnd();
    paramount.play('show-one-e5', 2700, Date.now() - 60_000);
    const connection = await getConnection(USER_ID, 'paramount', true);
    if (!connection) {
      throw new Error('no connection');
    }
    await queueSync(USER_ID, 'paramount', connection, { nightly: true });
    expect((await runToEnd()).at(-1)).toBe('done');
    expect(written().get(5)).toMatchObject({ source: 'paramount-sync' });
  });
});
