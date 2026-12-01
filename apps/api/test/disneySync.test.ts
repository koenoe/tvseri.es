import { beforeEach, describe, expect, it, vi } from 'vitest';

import { decryptSecret, encryptSecret } from '@/lib/connections/crypto';
import type { ConnectionSyncMessage } from '@/lib/connections/request';
import { runSync } from '@/lib/connections/sync';
import { getConnection, saveConnection } from '@/lib/db/connections';
import { mintLinkCode } from '@/lib/db/connections/linkCode';
import { type DisneyAccess, toSecret } from '@/lib/disney/secret';

import { db, sqsMessages } from './db';
import { ACCESS_TOKEN, type FakeDisney, fakeDisney } from './fakeDisney';
import { fakeFetch, onTmdb } from './fakeHttp';
import { fakeKms } from './fakeKms';
import { fakeShow } from './fixtures/tmdb';
import { request } from './request';
import { seedUser, USER_ID } from './seed';

vi.mock('@tvseri.es/utils', async (original) => ({
  ...(await original<typeof import('@tvseri.es/utils')>()),
  // The service's pauses pass at once; the link's 11-second budget never
  // runs out
  sleep: (ms: number) =>
    ms >= 10_000 ? new Promise<void>(() => {}) : Promise.resolve(),
}));
vi.mock('@/lib/connections/pace', () => ({
  createPacer: () => async () => {},
  humanPauseMs: () => 0,
}));

/**
 * The Disney+ sync through the shared sync loop: the first step lists the
 * market's catalogue and hands over, the next reads and writes, every step
 * with the access token the member's browser handed over (the server can't
 * refresh one). Sync now goes through the extension: its link renews the
 * token and queues the run.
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

const HOUR = 3_600_000;

const access = (over: Partial<DisneyAccess> = {}): DisneyAccess => ({
  accessToken: ACCESS_TOKEN,
  country: 'GB',
  expiresAt: Date.now() + 3 * HOUR,
  kids: false,
  ...over,
});

/** The stored connection's token, as the sync loop would open it */
const storedAccess = async () =>
  JSON.parse(
    await decryptSecret(
      USER_ID,
      'disney',
      (await getConnection(USER_ID, 'disney'))?.secret ?? '',
    ),
  ) as DisneyAccess;

const linked = async () => {
  const connection = await getConnection(USER_ID, 'disney');
  if (!connection) {
    throw new Error('not linked');
  }
  return connection;
};

/** The extension's link at Sync now: the code the card minted, a fresh token */
const linkAtSyncNow = async (
  storage: Readonly<Record<string, unknown>>,
  since: number | null = null,
) => {
  const { code } = await mintLinkCode(USER_ID, 'disney', Date.now(), {
    since,
  });
  return request('/connections/disney/link', {
    body: { code, cookies: [], storage },
    method: 'POST',
  });
};

const browserToken = (over: Readonly<Record<string, unknown>> = {}) => ({
  accessToken: 'fake-access-fresh',
  country: 'GB',
  expiresAt: Date.now() + 4 * HOUR,
  kids: false,
  profileId: 'profile-koen',
  ...over,
});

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
    secret: await encryptSecret(USER_ID, 'disney', toSecret(access())),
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

  it('reads with the browser’s token at every step, never refreshing', async () => {
    await request('/me/connections/disney/sync', {
      as: USER_ID,
      method: 'POST',
    });
    await runToEnd();
    expect(disney.callsTo('/graph/v1/device/graphql')).toHaveLength(0);
    expect((await storedAccess()).accessToken).toBe(ACCESS_TOKEN);
  });

  // Not a fault, not signed out and no alarm: the card asks for Sync now
  it('stops as expired when the token has run out, the connection still fine', async () => {
    const error = vi.spyOn(console, 'error');
    await saveConnection({
      ...(await linked()),
      secret: await encryptSecret(
        USER_ID,
        'disney',
        toSecret(access({ expiresAt: Date.now() - 1000 })),
      ),
    });
    await request('/me/connections/disney/sync', {
      as: USER_ID,
      method: 'POST',
    });
    expect(await runToEnd()).toEqual(['failed']);
    const connection = await getConnection(USER_ID, 'disney');
    expect(connection?.sync).toMatchObject({ error: 'expired' });
    expect(connection?.status).toBe('ok');
    expect(error).not.toHaveBeenCalled();
  });
});

describe('Sync now through the extension', () => {
  it('renews the stored token and queues the run at once', async () => {
    disney.state.sessions.set('fake-access-fresh', 'profile-koen');
    const response = await linkAtSyncNow(browserToken());
    expect(response.status).toBe(201);
    expect(queued()).toHaveLength(1);
    expect((await storedAccess()).accessToken).toBe('fake-access-fresh');
    expect((await getConnection(USER_ID, 'disney'))?.sync?.state).toBe(
      'queued',
    );
    expect((await runToEnd()).at(-1)).toBe('done');
    expect((await getConnection(USER_ID, 'disney'))?.lastSyncedAt).not.toBe(
      null,
    );
  });

  // The first sync's How far back rides on the code the card minted
  it('runs the first sync from the day the member chose', async () => {
    disney.state.sessions.set('fake-access-fresh', 'profile-koen');
    const since = Date.now() - 86_400_000;
    await linkAtSyncNow(browserToken(), since);
    expect((await getConnection(USER_ID, 'disney'))?.sync).toMatchObject({
      since,
    });
  });

  // A Sync now carries on the run before it: its checkpoint, its plays
  // waiting on a later one, and when it last finished
  it('keeps where the syncs got to, unlike a fresh link', async () => {
    disney.state.sessions.set('fake-access-fresh', 'profile-koen');
    await request('/me/connections/disney/sync', {
      as: USER_ID,
      method: 'POST',
    });
    await runToEnd();
    const before = await getConnection(USER_ID, 'disney');
    await linkAtSyncNow(browserToken());
    const after = await getConnection(USER_ID, 'disney');
    expect(after?.lastSyncedAt).toBe(before?.lastSyncedAt);
    expect(after?.syncedThrough).toBe(before?.syncedThrough);
    expect(after?.sync?.state).toBe('queued');
    expect(after?.sync?.runId).not.toBe(before?.sync?.runId);
  });

  // The run under way reads the renewed token at its next step
  it('renews the token and leaves a run already under way to finish', async () => {
    disney.state.sessions.set('fake-access-fresh', 'profile-koen');
    await request('/me/connections/disney/sync', {
      as: USER_ID,
      method: 'POST',
    });
    const running = (await getConnection(USER_ID, 'disney'))?.sync?.runId;
    expect((await linkAtSyncNow(browserToken())).status).toBe(201);
    expect(queued()).toHaveLength(1);
    expect((await getConnection(USER_ID, 'disney'))?.sync?.runId).toBe(running);
    expect((await storedAccess()).accessToken).toBe('fake-access-fresh');
  });

  // A sync never switches profiles: Disconnect and connect for another
  it('refuses a token for another profile, leaving the connection and the code', async () => {
    disney.state.sessions.set('fake-access-fresh', 'profile-kids');
    const response = await linkAtSyncNow(
      browserToken({ profileId: 'profile-kids' }),
    );
    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({
      ok: false,
      reason: 'profile-changed',
    });
    expect(queued()).toHaveLength(0);
    expect((await storedAccess()).accessToken).toBe(ACCESS_TOKEN);
  });

  it('refuses a token that has nearly run out as signed out', async () => {
    const response = await linkAtSyncNow(
      browserToken({ expiresAt: Date.now() + 60_000 }),
    );
    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({
      ok: false,
      reason: 'signed-out',
    });
  });

  it('a Connect’s link queues nothing: the first sync waits for How far back', async () => {
    disney.state.sessions.set('fake-access-fresh', 'profile-koen');
    const { code } = await mintLinkCode(USER_ID, 'disney');
    const response = await request('/connections/disney/link', {
      body: { code, cookies: [], storage: browserToken() },
      method: 'POST',
    });
    expect(response.status).toBe(201);
    expect(queued()).toHaveLength(0);
  });
});
