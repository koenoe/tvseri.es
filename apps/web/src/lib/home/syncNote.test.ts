import type { ConnectionService, ConnectionSummary } from '@tvseri.es/schemas';
import { CONNECTION_PROVIDERS } from '@tvseri.es/utils';
import { describe, expect, it } from 'vitest';

import { planSyncNote, RECENT_SYNC_MS } from './syncNote';

const NOW = Date.UTC(2026, 11, 8, 9, 0);
const USERNAME = 'koen';

const okSync = (
  overrides: Partial<NonNullable<ConnectionSummary['sync']>> = {},
): NonNullable<ConnectionSummary['sync']> => ({
  error: null,
  films: 0,
  finishedAt: NOW - 4 * 60 * 60 * 1000,
  nightly: true,
  notThisShow: 0,
  requestedAt: NOW - 4 * 60 * 60 * 1000 - 1000,
  skipped: 0,
  stalled: false,
  state: 'ok',
  unresolved: 0,
  unresolvedOverflow: 0,
  written: 0,
  ...overrides,
});

const connection = (
  service: ConnectionService,
  overrides: Partial<ConnectionSummary> = {},
): ConnectionSummary => ({
  lastSyncedAt: NOW - 4 * 60 * 60 * 1000,
  profileName: null,
  service,
  status: 'ok',
  sync: okSync(),
  unresolvedCount: 0,
  ...overrides,
});

describe('planSyncNote', () => {
  it('returns null when nothing is linked', () => {
    expect(
      planSyncNote({ connections: [], now: NOW, username: USERNAME }),
    ).toBeNull();
  });

  it('surfaces problems before recent episodes and review counts', () => {
    const base = {
      connections: [
        connection('netflix', {
          sync: okSync({ written: 4 }),
          unresolvedCount: 2,
        }),
        connection('bbc', {
          sync: okSync({ error: 'failed', state: 'failed' }),
        }),
      ],
      now: NOW,
      username: USERNAME,
    };

    expect(planSyncNote(base)).toEqual({
      href: '/settings/connected-apps?app=bbc',
      kind: 'problem',
      problem: 'sync-stopped',
      serviceName: 'BBC iPlayer',
      tone: 'need',
    });

    expect(
      planSyncNote({
        connections: [connection('netflix', { status: 'signed-out' })],
        now: NOW,
        username: USERNAME,
      }),
    ).toEqual({
      href: '/settings/connected-apps?app=netflix',
      kind: 'problem',
      problem: 'signed-out',
      serviceName: 'Netflix',
      tone: 'need',
    });

    expect(
      planSyncNote({
        connections: [
          connection('prime', {
            sync: okSync({ stalled: true, state: 'running' }),
          }),
        ],
        now: NOW,
        username: USERNAME,
      }),
    ).toEqual({
      href: '/settings/connected-apps?app=prime',
      kind: 'problem',
      problem: 'sync-stopped',
      serviceName: 'Prime Video',
      tone: 'need',
    });

    expect(
      planSyncNote({
        connections: [
          connection('netflix', {
            sync: okSync({ error: 'profile-changed', state: 'failed' }),
          }),
        ],
        now: NOW,
        username: USERNAME,
      }),
    ).toEqual({
      href: '/settings/connected-apps?app=netflix',
      kind: 'problem',
      problem: 'profile-changed',
      serviceName: 'Netflix',
      tone: 'need',
    });
  });

  it('does not treat a manual-sync expired token as a stopped problem', () => {
    expect(
      planSyncNote({
        connections: [
          connection('disney', {
            sync: okSync({ error: 'expired', state: 'failed' }),
          }),
        ],
        now: NOW,
        username: USERNAME,
      }),
    ).toBeNull();
  });

  it('orders multiple problems by saved watch providers first, then CONNECTION_SERVICES order', () => {
    const connections = [
      connection('netflix', { status: 'signed-out' }),
      connection('bbc', {
        sync: okSync({ error: 'failed', state: 'failed' }),
      }),
    ];

    expect(
      planSyncNote({
        connections,
        now: NOW,
        providers: [CONNECTION_PROVIDERS.bbc, CONNECTION_PROVIDERS.netflix],
        username: USERNAME,
      }),
    ).toEqual({
      count: 2,
      firstName: 'BBC iPlayer',
      href: '/settings/connected-apps?app=bbc',
      kind: 'multiple-need-you',
      tone: 'need',
    });

    expect(
      planSyncNote({
        connections,
        now: NOW,
        providers: [],
        username: USERNAME,
      }),
    ).toEqual({
      count: 2,
      firstName: 'Netflix',
      href: '/settings/connected-apps?app=netflix',
      kind: 'multiple-need-you',
      tone: 'need',
    });
  });

  it('links episodes + review to the first service with items to review', () => {
    expect(
      planSyncNote({
        connections: [
          connection('netflix', {
            sync: okSync({ written: 6 }),
            unresolvedCount: 1,
          }),
          connection('prime', {
            sync: okSync({ written: 2 }),
          }),
        ],
        now: NOW,
        username: USERNAME,
      }),
    ).toEqual({
      href: '/settings/connected-apps?app=netflix',
      kind: 'synced-and-review',
      reviewTotal: 1,
      serviceNames: 'Netflix and Prime Video',
      syncedAt: NOW - 4 * 60 * 60 * 1000,
      tone: 'calm',
      writtenTotal: 8,
    });
  });

  it('links recent episodes from one service to History filtered by its sync source', () => {
    expect(
      planSyncNote({
        connections: [
          connection('bbc', {
            sync: okSync({ written: 1 }),
          }),
        ],
        now: NOW,
        username: USERNAME,
      }),
    ).toEqual({
      href: '/u/koen/history?from=bbc-sync',
      kind: 'synced',
      serviceNames: 'BBC iPlayer',
      syncedAt: NOW - 4 * 60 * 60 * 1000,
      tone: 'calm',
      writtenTotal: 1,
    });
  });

  it('links recent episodes from two or more services to unfiltered History', () => {
    expect(
      planSyncNote({
        connections: [
          connection('netflix', { sync: okSync({ written: 6 }) }),
          connection('prime', { sync: okSync({ written: 2 }) }),
        ],
        now: NOW,
        username: USERNAME,
      }),
    ).toEqual({
      href: '/u/koen/history',
      kind: 'synced',
      serviceNames: 'Netflix and Prime Video',
      syncedAt: NOW - 4 * 60 * 60 * 1000,
      tone: 'calm',
      writtenTotal: 8,
    });
  });

  it('shows review-only when review entries remain without recent episodes', () => {
    expect(
      planSyncNote({
        connections: [
          connection('netflix', {
            sync: okSync({
              finishedAt: NOW - RECENT_SYNC_MS - 60_000,
              written: 4,
            }),
            unresolvedCount: 3,
          }),
        ],
        now: NOW,
        username: USERNAME,
      }),
    ).toEqual({
      href: '/settings/connected-apps?app=netflix',
      kind: 'review',
      reviewTotal: 3,
      serviceNames: 'Netflix',
      tone: 'calm',
    });
  });

  it('shows nothing-new with latest sync timestamp for quiet automatic syncs within 24h', () => {
    const netflixFinishedAt = NOW - 4 * 60 * 60 * 1000;
    const bbcFinishedAt = NOW - 2 * 60 * 60 * 1000;
    expect(
      planSyncNote({
        connections: [
          connection('netflix', {
            sync: okSync({ finishedAt: netflixFinishedAt, written: 0 }),
          }),
          connection('bbc', {
            sync: okSync({ finishedAt: bbcFinishedAt, written: 0 }),
          }),
        ],
        now: NOW,
        username: USERNAME,
      }),
    ).toEqual({
      href: '/u/koen/history',
      kind: 'nothing-new',
      syncedAt: bbcFinishedAt,
      tone: 'calm',
    });
  });

  it('ignores quiet manual-only syncs and stale automatic runs', () => {
    expect(
      planSyncNote({
        connections: [
          connection('disney', {
            sync: okSync({ finishedAt: NOW - 60_000, written: 0 }),
          }),
        ],
        now: NOW,
        username: USERNAME,
      }),
    ).toBeNull();

    expect(
      planSyncNote({
        connections: [
          connection('netflix', {
            sync: okSync({
              finishedAt: NOW - RECENT_SYNC_MS - 1,
              written: 0,
            }),
          }),
        ],
        now: NOW,
        username: USERNAME,
      }),
    ).toBeNull();
  });
});

describe('planSyncNote beside a first sync’s strip', () => {
  const since = Date.UTC(2026, 8, 1);

  it('says nothing while a first sync runs: the strip speaks for it', () => {
    const running = connection('netflix', {
      sync: okSync({
        finishedAt: null,
        nightly: false,
        since,
        state: 'running',
        written: 9,
      }),
    });
    expect(
      planSyncNote({ connections: [running], now: NOW, username: USERNAME }),
    ).toBeNull();
    // a problem elsewhere still says so: the strip doesn't
    expect(
      planSyncNote({
        connections: [running, connection('bbc', { status: 'signed-out' })],
        now: NOW,
        username: USERNAME,
      })?.kind,
    ).toBe('problem');
  });

  it('says nothing on the day a first sync finished, and takes over the next day', () => {
    const firstDone = connection('netflix', {
      sync: okSync({
        finishedAt: NOW - 60 * 60 * 1000,
        nightly: false,
        since,
        written: 12,
      }),
    });
    expect(
      planSyncNote({ connections: [firstDone], now: NOW, username: USERNAME }),
    ).toBeNull();
    // closed (its ×), it leaves the word to the note at once
    expect(
      planSyncNote({
        connections: [firstDone],
        now: NOW,
        stripClosedAt: NOW,
        username: USERNAME,
      }),
    ).toMatchObject({ kind: 'synced', writtenTotal: 12 });
    // 05:00 the next UTC day, inside the 24 hours "Last night" covers
    expect(
      planSyncNote({
        connections: [firstDone],
        now: NOW + 20 * 60 * 60 * 1000,
        username: USERNAME,
      }),
    ).toMatchObject({ kind: 'synced', writtenTotal: 12 });
  });
});
