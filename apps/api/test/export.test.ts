import type { ExportEverything } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import { db } from './db';
import { request } from './request';
import { OTHER_USER_ID, seedUser, USER_ID } from './seed';

const watched = (
  seriesId: number,
  season: number,
  episode: number,
  extra: Record<string, unknown> = {},
) => ({
  episodeNumber: episode,
  episodeTitle: `Ep ${episode}`,
  pk: `USER#${USER_ID}`,
  runtime: 45,
  seasonNumber: season,
  seriesId,
  sk: `SERIES#${seriesId}#S${String(season).padStart(3, '0')}#E${String(episode).padStart(3, '0')}`,
  title: `Show ${seriesId}`,
  userId: USER_ID,
  watchedAt: Date.parse('2025-07-02T20:58:00Z'),
  ...extra,
});

describe('GET /me/export/history.csv', () => {
  it('needs a signed-in user', async () => {
    expect((await request('/me/export/history.csv')).status).toBe(401);
  });

  it('writes the importer columns, oldest first, an undated row with an empty date', async () => {
    seedUser();
    seedUser({ id: OTHER_USER_ID, username: 'other' });
    db.seed('Watched', [
      watched(2, 1, 1, {
        title: 'Fargo, "Year One"',
        watchedAt: Date.parse('2025-08-01T10:00:00Z'),
        watchProviderName: 'Netflix',
      }),
      watched(1, 1, 2),
      watched(1, 1, 1, {
        dateUnknown: true,
        watchedAt: Date.parse('2026-01-01T00:00:00Z'),
      }),
      {
        ...watched(9, 1, 1),
        pk: `USER#${OTHER_USER_ID}`,
        userId: OTHER_USER_ID,
      },
    ]);

    const response = await request('/me/export/history.csv', { as: USER_ID });

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe(
      'text/csv; charset=utf-8',
    );
    expect(response.headers.get('content-disposition')).toMatch(
      /^attachment; filename="tvseries-history-\d{4}-\d{2}-\d{2}\.csv"$/,
    );
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(await response.text()).toBe(
      [
        'title,season,episode,date,watchProvider',
        'Show 1,1,2,2025-07-02,',
        '"Fargo, ""Year One""",1,1,2025-08-01,Netflix',
        'Show 1,1,1,,',
        '',
      ].join('\r\n'),
    );
  });

  it('is just the header for a user without history', async () => {
    seedUser();

    const response = await request('/me/export/history.csv', { as: USER_ID });

    expect(await response.text()).toBe(
      'title,season,episode,date,watchProvider\r\n',
    );
  });
});

describe('GET /me/export/everything.json', () => {
  it('has the profile, lists, watched, prefs, follows and the Plex link, without secrets', async () => {
    seedUser({ country: 'NL', name: 'Wren' });
    seedUser({ id: OTHER_USER_ID, username: 'other' });
    db.seed('Watched', [
      watched(1, 1, 1, { dateUnknown: true }),
      watched(1, 1, 2, { watchProviderName: 'Netflix' }),
    ]);
    db.seed('Lists', [
      {
        createdAt: 5,
        pk: `USER#${USER_ID}`,
        sk: 'LIST#FAVORITES#ITEM#1',
        title: 'Show 1',
      },
      {
        createdAt: 6,
        pk: `USER#${USER_ID}`,
        sk: 'LIST#WATCHLIST#ITEM#2',
        title: 'Show 2',
      },
      {
        createdAt: 7,
        pk: `USER#${USER_ID}`,
        sk: 'LIST#CUSTOM#01JCUSTOMLIST#ITEM#3',
        title: 'Show 3',
      },
      {
        pk: `USER#${USER_ID}`,
        sk: 'PREF#SERIES#1',
        skipped: new Set(['S01E03']),
      },
    ]);
    db.seed('Follow', [
      {
        followerId: USER_ID,
        followingId: OTHER_USER_ID,
        gsi1pk: `USER#${OTHER_USER_ID}#FOLLOWERS`,
        gsi1sk: `1#${USER_ID}`,
        gsi2pk: `USER#${USER_ID}#FOLLOWING`,
        gsi2sk: `1#${OTHER_USER_ID}`,
        pk: `FOLLOW#${USER_ID}#${OTHER_USER_ID}`,
        sk: `FOLLOW#${USER_ID}#${OTHER_USER_ID}`,
      },
    ]);
    db.seed('WebhookTokens', [
      {
        gsi1pk: `USER#${USER_ID}#TYPE#plex`,
        pk: 'TOKEN#super-secret-token',
        token: 'super-secret-token',
        type: 'plex',
        userId: USER_ID,
      },
    ]);

    const response = await request('/me/export/everything.json', {
      as: USER_ID,
    });
    const text = await response.text();
    const body = JSON.parse(text) as ExportEverything;

    expect(response.headers.get('content-type')).toBe('application/json');
    expect(response.headers.get('content-disposition')).toMatch(
      /^attachment; filename="tvseries-everything-\d{4}-\d{2}-\d{2}\.json"$/,
    );
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(text).not.toContain('super-secret-token');
    expect(body.profile).toMatchObject({
      country: 'NL',
      id: USER_ID,
      name: 'Wren',
    });
    expect(body.profile).not.toHaveProperty('role');
    expect(body.profile).not.toHaveProperty('version');
    expect(body.lists).toEqual({
      '01JCUSTOMLIST': [{ addedAt: 7, id: 3, title: 'Show 3' }],
      FAVORITES: [{ addedAt: 5, id: 1, title: 'Show 1' }],
      WATCHLIST: [{ addedAt: 6, id: 2, title: 'Show 2' }],
    });
    expect(
      body.watched.map((w) => [
        w.episodeNumber,
        w.watchedAt === null,
        w.watchProvider,
      ]),
    ).toEqual(
      [
        [1, true, null],
        [2, false, 'Netflix'],
      ].sort(),
    );
    expect(body.prefs).toEqual([
      expect.objectContaining({ seriesId: 1, skipped: ['S01E03'] }),
    ]);
    expect(body.following).toEqual([{ id: OTHER_USER_ID, username: 'other' }]);
    expect(body.followers).toEqual([]);
    expect(body.connections).toEqual({
      disconnected: [],
      plex: true,
      streaming: [],
    });
  });

  it('says no Plex link when there is none', async () => {
    seedUser();

    const body = (await (
      await request('/me/export/everything.json', { as: USER_ID })
    ).json()) as ExportEverything;

    expect(body.connections).toEqual({
      disconnected: [],
      plex: false,
      streaming: [],
    });
    expect(body.reviewList).toEqual([]);
    expect(body.watched).toEqual([]);
  });

  it('has the streaming connections and their review list, never a session or anything to read it with', async () => {
    seedUser();
    const pk = `USER#${USER_ID}`;
    db.seed('Connections', [
      {
        createdAt: Date.parse('2026-11-01T10:00:00Z'),
        lastSyncedAt: Date.parse('2026-11-20T04:00:00Z'),
        latestEpisodeTitle: null,
        latestTitle: null,
        latestWatchedAt: null,
        pk,
        profileId: 'PROFILEGUID',
        profileName: 'Wren',
        secret: 'sealed-session-blob',
        service: 'prime',
        sk: 'SERVICE#prime',
        status: 'ok',
        sync: {
          cursor: { page: 2, token: 'opaque-cursor-token' },
          runId: 'run-1',
          state: 'ok',
        },
        syncedThrough: Date.parse('2026-11-19T21:00:00Z'),
        total: null,
        userAgent: 'Mozilla/5.0 (linking browser)',
        userId: USER_ID,
        via: 'extension',
      },
      {
        chainId: 'run-1',
        createdAt: 1,
        kind: 'episode-not-found',
        pk,
        row: { episode: 'Part 2 · 3', season: 5, title: 'Vikings' },
        sk: 'UNRESOLVED#prime#abc',
        watchedAt: Date.parse('2026-11-18T20:00:00Z'),
      },
      {
        pk,
        resolvedAt: Date.parse('2026-11-21T08:00:00Z'),
        sk: 'CLOSED#prime#def',
      },
      { open: 1, pk, sk: 'UNRESOLVEDCOUNT#prime' },
      {
        pk,
        profileId: 'OLDGUID',
        sk: 'RESUME#netflix',
        syncedThrough: Date.parse('2026-10-01T12:00:00Z'),
      },
      { code: 'live-link-code', pk, sk: 'LINKCODE' },
    ]);

    const response = await request('/me/export/everything.json', {
      as: USER_ID,
    });
    const text = await response.text();
    const body = JSON.parse(text) as ExportEverything;

    expect(body.connections.streaming).toEqual([
      {
        lastSyncedAt: '2026-11-20T04:00:00.000Z',
        linkedAt: '2026-11-01T10:00:00.000Z',
        profileName: 'Wren',
        service: 'prime',
        status: 'ok',
        syncedThrough: '2026-11-19T21:00:00.000Z',
      },
    ]);
    // Disconnected, its sync position kept for a link from the same profile
    expect(body.connections.disconnected).toEqual([
      { service: 'netflix', syncedThrough: '2026-10-01T12:00:00.000Z' },
    ]);
    expect(body.reviewList).toEqual([
      {
        closedAt: '2026-11-21T08:00:00.000Z',
        key: 'def',
        kind: null,
        row: null,
        service: 'prime',
        state: 'resolved',
        watchedAt: null,
      },
      {
        closedAt: null,
        key: 'abc',
        kind: 'episode-not-found',
        row: { episode: 'Part 2 · 3', season: 5, title: 'Vikings' },
        service: 'prime',
        state: 'open',
        watchedAt: '2026-11-18T20:00:00.000Z',
      },
    ]);
    for (const stored of [
      'sealed-session-blob',
      'opaque-cursor-token',
      'linking browser',
      'live-link-code',
      'PROFILEGUID',
      'OLDGUID',
    ]) {
      expect(text).not.toContain(stored);
    }
    for (const attribute of ['secret', 'sync', 'cursor', 'userAgent']) {
      expect(text).not.toContain(`"${attribute}"`);
    }
  });
});
