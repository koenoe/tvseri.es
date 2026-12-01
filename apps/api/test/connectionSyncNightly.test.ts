import { GetItemCommand } from '@aws-sdk/client-dynamodb';
import { SQSClient } from '@aws-sdk/client-sqs';
import { sleep } from '@tvseri.es/utils';
import { describe, expect, it, vi } from 'vitest';

import { handler } from '@/lambdas/connectionSyncNightly';
import type { ConnectionSyncMessage } from '@/lib/connections/request';
import { getConnection, saveConnection } from '@/lib/db/connections';
import { claimSync } from '@/lib/db/connections/sync';

import { db, sqsMessages } from './db';

const QUEUE = 'https://sqs.test/connection-sync';

const fail = (): never => {
  throw new Error('not linked');
};

const link = (
  userId: string,
  status: 'ok' | 'signed-out' = 'ok',
  lastSyncedAt: number | null = 1,
  service: 'disney' | 'hbomax' | 'netflix' = 'netflix',
) =>
  saveConnection({
    createdAt: 1,
    lastSyncedAt,
    latestEpisodeTitle: null,
    latestTitle: null,
    latestWatchedAt: null,
    profileId: 'profile',
    profileName: null,
    secret: 'v1.sealed',
    service,
    status,
    total: null,
    userAgent: null,
    userId,
    via: 'extension',
  });

const queued = () =>
  sqsMessages
    .filter((message) => message.queueUrl === QUEUE)
    .map((message) => (message.body as ConnectionSyncMessage).userId)
    .sort();

describe('the nightly connection sync', () => {
  it('queues every linked connection but a signed-out one', async () => {
    await link('USER_A');
    await link('USER_B');
    await link('USER_C', 'signed-out');
    // Not a connection: the scan skips other items
    db.seed('Connections', [{ pk: 'CODE#1234', sk: 'CODE', userId: 'USER_A' }]);

    expect(await handler()).toEqual({
      busy: 0,
      expired: 0,
      failed: 0,
      manual: 0,
      queued: 2,
      scrubbed: 0,
      signedOut: 1,
      waiting: 0,
    });
    expect(queued()).toEqual(['USER_A', 'USER_B']);
    // Each waits its own part of the 15 minutes
    for (const message of sqsMessages.filter((m) => m.queueUrl === QUEUE)) {
      expect(message.delaySeconds).toBeGreaterThanOrEqual(0);
      expect(message.delaySeconds).toBeLessThan(900);
    }
  });

  // Its token lasts hours: only the member's Sync now hands over another
  it('skips a manual-sync service, synced only when the member presses Sync now', async () => {
    await link('USER_A', 'ok', 1, 'disney');
    await link('USER_B');
    expect(await handler()).toMatchObject({ manual: 1, queued: 1 });
    expect(queued()).toEqual(['USER_B']);
  });

  // Sealed before manual sync, a refresh token the server can't use: the
  // night's scan deletes it, unopened, whether or not the member visits
  it('deletes a manual-sync service’s sign-in from before manual sync', async () => {
    await link('USER_A', 'ok', 1, 'disney');
    await saveConnection({
      ...((await getConnection('USER_A', 'disney')) ?? fail()),
      secret: 'v1.sealed',
      secretExpiresAt: Date.now() + 3_600_000,
    });
    await link('USER_B', 'ok', 1, 'disney');
    expect(await handler()).toMatchObject({ manual: 2, scrubbed: 1 });
    const items = db.dump('Connections') as Array<Record<string, unknown>>;
    const secretOf = (userId: string) =>
      items.find((item) => item.userId === userId && item.service === 'disney')
        ?.secret;
    expect(secretOf('USER_A')).toBe('v1.sealed');
    expect(secretOf('USER_B')).toBeUndefined();
  });

  // A Connect with no sync after it, or a run that stalled, leaves a token
  // no run will read: gone once it has run out
  it('deletes a manual-sync service’s token once it has run out', async () => {
    for (const [userId, expiresAt] of [
      ['USER_A', Date.now() - 1000],
      ['USER_B', Date.now() + 3_600_000],
    ] as const) {
      await link(userId, 'ok', 1, 'disney');
      await saveConnection({
        ...((await getConnection(userId, 'disney')) ?? fail()),
        secret: 'v1.sealed',
        secretExpiresAt: expiresAt,
      });
    }
    expect(await handler()).toMatchObject({ expired: 1, manual: 2 });
    const items = db.dump('Connections') as Array<Record<string, unknown>>;
    const itemOf = (userId: string) =>
      items.find((item) => item.userId === userId && item.service === 'disney');
    expect(itemOf('USER_A')).not.toHaveProperty('secret');
    expect(itemOf('USER_A')).not.toHaveProperty('secretExpiresAt');
    expect(itemOf('USER_B')?.secret).toBe('v1.sealed');
  });

  // HBO Max's run then asks only about candidates, between weekly sweeps
  it('says the cron queued the run, keeping the last full sweep', async () => {
    // Midday: the last run finished the same night
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.parse('2026-12-02T12:00:00Z'));
    await link('USER_A', 'ok', Date.now() - 86_400_000, 'hbomax');
    const connection = await getConnection('USER_A', 'hbomax');
    if (!connection) {
      throw new Error('not linked');
    }
    // Last night's run swept everything and finished
    const now = Date.now();
    db.seed('Connections', [
      {
        ...db.dump('Connections').find(({ sk }) => sk === 'SERVICE#hbomax'),
        sync: {
          error: null,
          films: 0,
          finishedAt: now - 60_000,
          full: true,
          heartbeatAt: now - 60_000,
          lastFullSweepAt: now - 60_000,
          newest: null,
          page: 1,
          requestedAt: now - 600_000,
          runId: 'run-last',
          skipped: 0,
          state: 'ok',
          stopBefore: null,
          strikes: 0,
          unresolved: 0,
          unresolvedOverflow: 0,
          written: 0,
        },
        syncedThrough: now - 86_400_000,
      },
    ]);
    expect(await handler()).toMatchObject({ queued: 1 });
    const sync = (await getConnection('USER_A', 'hbomax'))?.sync;
    expect(sync).toMatchObject({
      lastFullSweepAt: now - 60_000,
      nightly: true,
    });
    // The run decides, by its reader
    expect(sync?.full).toBeUndefined();
    vi.useRealTimers();
  });

  it('never starts a first sync: the viewer chooses when, and how far back', async () => {
    await link('USER_A');
    await link('USER_NEW', 'ok', null);
    expect(await handler()).toMatchObject({ queued: 1, waiting: 1 });
    expect(queued()).toEqual(['USER_A']);
  });

  it('carries on a first sync the viewer started', async () => {
    await link('USER_NEW', 'ok', null);
    const connection = await getConnection('USER_NEW', 'netflix');
    if (!connection) {
      throw new Error('not linked');
    }
    await claimSync('USER_NEW', 'netflix', connection);
    sqsMessages.length = 0;
    // The run went quiet: the nightly may take it over
    vi.setSystemTime(Date.now() + 60 * 60 * 1000);
    expect(await handler()).toMatchObject({ queued: 1, waiting: 0 });
    vi.useRealTimers();
  });

  it('leaves a run that is already going alone', async () => {
    await link('USER_A');
    await handler();
    expect(await handler()).toMatchObject({ busy: 1, queued: 0 });
    expect(queued()).toEqual(['USER_A']);
  });

  // Before the run had its own item it lived on the connection item
  it('claims a connection whose last run is stored on the connection item', async () => {
    await link('USER_A');
    const claimed = await claimSync(
      'USER_A',
      'netflix',
      (await getConnection('USER_A', 'netflix')) ?? fail(),
    );
    const items = db.dump('Connections');
    const own = items.find((item) => item.sk === 'SYNC#netflix');
    const connection = items.find((item) => item.sk === 'SERVICE#netflix');
    db.table('Connections').delete({ pk: own?.pk, sk: own?.sk });
    db.table('Connections').put({
      ...connection,
      sync: { ...claimed, finishedAt: 2, state: 'ok' },
    });
    sqsMessages.length = 0;
    await handler();
    expect(queued()).toEqual(['USER_A']);
    expect(
      db
        .dump('Connections')
        .filter((item) => item.sync !== undefined)
        .map((item) => item.sk),
    ).toEqual(['SYNC#netflix']);
  });

  it('claims from the scan, without reading each connection again', async () => {
    await link('USER_A');
    await link('USER_B');
    db.calls.length = 0;
    await handler();
    expect(db.calls.some((call) => call instanceof GetItemCommand)).toBe(false);
    expect(queued()).toEqual(['USER_A', 'USER_B']);
  });

  it('queues up to ten at once', async () => {
    const users = Array.from({ length: 25 }, (_, n) => `USER_${n}`);
    for (const user of users) {
      await link(user);
    }
    const send = vi.mocked(SQSClient.prototype.send);
    const original = send.getMockImplementation()!;
    let active = 0;
    let most = 0;
    send.mockImplementation((async (...args: Parameters<typeof original>) => {
      active += 1;
      most = Math.max(most, active);
      await sleep(5);
      active -= 1;
      return original(...args);
    }) as typeof original);
    try {
      expect(await handler()).toMatchObject({ queued: 25 });
    } finally {
      send.mockImplementation(original);
    }
    expect(most).toBeGreaterThan(1);
    expect(most).toBeLessThanOrEqual(10);
  });
});

describe('a claim from a snapshot', () => {
  it('claims nothing once the stored run moved on since the snapshot', async () => {
    await link('USER_A');
    const snapshot = await getConnection('USER_A', 'netflix');
    // Sync now got there first
    expect(await claimSync('USER_A', 'netflix', snapshot!)).not.toBeNull();
    const key = { pk: 'USER#USER_A', sk: 'SERVICE#netflix' };
    const item = db.table('Connections').get(key)!;
    const ran = { ...(item.sync as object), state: 'failed' };
    db.table('Connections').put({ ...item, sync: ran });
    // The snapshot had no run: it must not start over the newer one
    expect(await claimSync('USER_A', 'netflix', snapshot!)).toBeNull();
    expect(db.table('Connections').get(key)?.sync).toEqual(ran);
  });
});
