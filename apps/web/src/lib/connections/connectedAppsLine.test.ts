import {
  CONNECTION_SERVICES,
  type ConnectionStatus,
  type WebhookStatus,
} from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import {
  connectableAppsLine,
  connectedAppIds,
  connectedAppsMoment,
  connectedAppsSummary,
  connectedAppsText,
} from '@/lib/connections/connectedAppsLine';

const plex = (over: Partial<WebhookStatus> = {}) =>
  ({
    connected: true,
    lastReceivedAt: null,
    paused: false,
    urlWorks: true,
    ...over,
  }) as WebhookStatus;

const netflix = (over: Partial<ConnectionStatus> = {}) => ({
  netflix: {
    connected: true,
    lastSyncedAt: null,
    status: 'ok',
    ...over,
  } as ConnectionStatus,
});

const text = (...args: Parameters<typeof connectedAppsSummary>) =>
  connectedAppsText(connectedAppsSummary(...args));

describe('the Connected apps summary', () => {
  it('names the one connected app with its state', () => {
    expect(text(plex({ lastReceivedAt: 1 }), {})).toBe('Plex receiving');
    expect(text(null, netflix())).toBe('Netflix · first sync to start');
    expect(text(plex({ connected: false }), netflix({ lastSyncedAt: 1 }))).toBe(
      'Netflix connected',
    );
  });

  it('says a first sync is running once it is asked for, until it ends', () => {
    const run = {
      error: null,
      films: 0,
      finishedAt: null,
      notThisShow: 0,
      requestedAt: 1,
      skipped: 0,
      stalled: false,
      unresolved: 0,
      unresolvedOverflow: 0,
      written: 0,
    } as const;
    for (const state of ['queued', 'running'] as const) {
      expect(text(null, netflix({ sync: { ...run, state } }))).toBe(
        'Netflix · first sync running',
      );
      // a nightly run is no news here
      expect(
        text(null, netflix({ lastSyncedAt: 1, sync: { ...run, state } })),
      ).toBe('Netflix connected');
    }
    expect(
      text(
        null,
        netflix({ sync: { ...run, stalled: true, state: 'running' } }),
      ),
    ).toBe('Netflix sync stopped');
  });

  it('names two, in the page’s order, and counts three or more', () => {
    expect(text(plex(), netflix({ lastSyncedAt: 1 }))).toBe(
      'Netflix, Plex connected',
    );
    expect(
      text(plex(), {
        ...netflix({ lastSyncedAt: 1 }),
        prime: {
          connected: true,
          lastSyncedAt: 1,
          status: 'ok',
        } as ConnectionStatus,
      }),
    ).toBe('3 apps connected');
  });

  it('puts what needs the viewer before the count', () => {
    expect(
      text(plex(), netflix({ lastSyncedAt: 1, status: 'signed-out' })),
    ).toBe('Netflix signed out');
    expect(
      text(
        plex({ urlWorks: false }),
        netflix({ lastSyncedAt: 1, status: 'signed-out' }),
      ),
    ).toBe('Netflix signed out · +1 more');
    expect(
      text(plex(), {
        bbc: {
          connected: true,
          lastSyncedAt: 1,
          status: 'ok',
          sync: {
            error: 'failed',
            films: 0,
            finishedAt: 1,
            notThisShow: 0,
            requestedAt: 1,
            skipped: 0,
            stalled: false,
            state: 'failed',
            unresolved: 0,
            unresolvedOverflow: 0,
            written: 0,
          },
        } as ConnectionStatus,
      }),
    ).toBe('BBC iPlayer sync stopped');
    expect(
      text(plex(), {
        netflix: {
          connected: true,
          lastSyncedAt: 1,
          status: 'ok',
          sync: {
            error: 'profile-changed',
            films: 0,
            finishedAt: 1,
            notThisShow: 0,
            requestedAt: 1,
            skipped: 0,
            stalled: false,
            state: 'failed',
            unresolved: 0,
            unresolvedOverflow: 0,
            written: 0,
          },
        } as ConnectionStatus,
      }),
    ).toBe('Netflix needs you');
    expect(
      text(plex(), {
        disney: {
          connected: true,
          lastSyncedAt: 1,
          status: 'ok',
          sync: {
            error: 'expired',
            films: 0,
            finishedAt: 1,
            notThisShow: 0,
            requestedAt: 1,
            skipped: 0,
            stalled: false,
            state: 'failed',
            unresolved: 0,
            unresolvedOverflow: 0,
            written: 0,
          },
        } as ConnectionStatus,
      }),
    ).toBe('Disney+, Plex connected');
  });

  it('invites when nothing is connected or nothing answered', () => {
    expect(connectedAppsSummary(null, {})).toEqual({ kind: 'none' });
    expect(
      text(plex({ connected: false }), netflix({ connected: false })),
    ).toBe(connectableAppsLine());
  });
});

describe('the summary’s moment', () => {
  const moment = (...args: Parameters<typeof connectedAppsSummary>) =>
    connectedAppsMoment(connectedAppsSummary(...args), args[0]);

  it('ends Plex receiving, alone, with its last scrobble', () => {
    expect(moment(plex({ lastReceivedAt: 1_000 }), {})).toEqual({
      at: 1_000,
      prefix: 'Plex receiving · ',
    });
  });

  it('has none beside another app, or while Plex isn’t receiving', () => {
    expect(
      moment(plex({ lastReceivedAt: 1_000 }), netflix({ lastSyncedAt: 1 })),
    ).toBeNull();
    expect(
      moment(plex({ lastReceivedAt: 1_000, paused: true }), {}),
    ).toBeNull();
    expect(moment(plex(), {})).toBeNull();
    expect(moment(null, netflix({ lastSyncedAt: 1 }))).toBeNull();
  });
});

describe('connectedAppIds: the count Connected apps’ placeholder goes by', () => {
  const none = Object.fromEntries(
    CONNECTION_SERVICES.map((id) => [
      id,
      { connected: false } as ConnectionStatus,
    ]),
  );

  it('has every connected app, Plex too, and none when none is', () => {
    expect(connectedAppIds(plex(), { ...none, ...netflix() })).toEqual([
      'netflix',
      'plex',
    ]);
    expect(connectedAppIds(plex({ connected: false }), none)).toEqual([]);
  });

  it('says nothing while one didn’t answer, rather than a count too low', () => {
    expect(connectedAppIds(null, { ...none, ...netflix() })).toBeNull();
    expect(connectedAppIds(plex(), { ...none, netflix: null })).toBeNull();
  });
});
