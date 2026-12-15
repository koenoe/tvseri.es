import { describe, expect, it, vi } from 'vitest';

import { saveConnection } from '@/lib/db/connections';

import { db } from './db';
import { request } from './request';
import { seedUser, USER_ID } from './seed';

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 10, 12, 12);

const status = async () => {
  const response = await request('/me/setup', { as: USER_ID });
  expect(response.status).toBe(200);
  expect(response.headers.get('cache-control')).toBe('private, no-store');
  return response.json();
};

const welcome = (body: unknown) =>
  request('/me/welcome', { as: USER_ID, body, method: 'PUT' });

const listItem = (list: string, id: number) => ({
  createdAt: NOW,
  gsi2pk: `LIST#${USER_ID}#${list}`,
  gsi2sk: NOW,
  id,
  pk: `USER#${USER_ID}`,
  sk: `LIST#${list}#ITEM#${id}`,
});

const plexToken = {
  createdAt: new Date(NOW).toISOString(),
  gsi1pk: `USER#${USER_ID}#TYPE#plex`,
  pk: 'TOKEN#abcdefabcdefabcdefabcdef',
  token: 'abcdefabcdefabcdefabcdef',
  type: 'plex',
  userId: USER_ID,
};

const NONE = {
  history: false,
  services: false,
  username: false,
  watched: false,
  watching: false,
};

const newUser = (overrides: Readonly<Record<string, unknown>> = {}) =>
  seedUser({ createdAt: new Date(NOW - DAY).toISOString(), ...overrides });

describe('Setup status', () => {
  it('starts at 0 of 5 for a new member who has not seen the welcome', async () => {
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
    newUser();
    expect(await status()).toEqual({
      doneCount: 0,
      hidden: false,
      parts: NONE,
      welcomeSeen: false,
    });
  });

  it('counts every part from what the member has', async () => {
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
    newUser({
      usernameChosenAt: NOW - 1,
      watchProviders: [
        { id: 8, logo: '', logoPath: '/n.png', name: 'Netflix' },
      ],
      welcomeSeenAt: NOW - 2,
    });
    db.seed('Lists', [listItem('IN_PROGRESS', 1), listItem('WATCHED', 2)]);
    expect(await status()).toEqual({
      doneCount: 4,
      hidden: false,
      parts: {
        ...NONE,
        services: true,
        username: true,
        watched: true,
        watching: true,
      },
      welcomeSeen: true,
    });

    db.seed('WebhookTokens', [plexToken]);
    // All five: the row is gone at once
    expect(await status()).toMatchObject({ doneCount: 5, hidden: true });
  });

  // Seen it all on a series still running lands on Up to date: it is both
  // followed (its next episodes come) and seen
  it('counts Up to date as watching and as watched', async () => {
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
    newUser();
    db.seed('Lists', [listItem('UP_TO_DATE', 1)]);
    expect(await status()).toMatchObject({
      parts: { watched: true, watching: true },
    });
  });

  it('counts the watchlist as watching', async () => {
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
    newUser();
    db.seed('Lists', [listItem('WATCHLIST', 1)]);
    expect(await status()).toMatchObject({
      parts: { watched: false, watching: true },
    });
  });

  it('counts an import as history', async () => {
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
    newUser({
      lastImport: { createdAt: NOW - DAY, importId: 'x', written: 10 },
    });
    expect(await status()).toMatchObject({ parts: { history: true } });
  });

  it('counts a connected streaming service as history', async () => {
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
    newUser();
    await saveConnection({
      createdAt: NOW - DAY,
      lastSyncedAt: null,
      latestEpisodeTitle: null,
      latestTitle: null,
      latestWatchedAt: null,
      profileId: 'PROFILE',
      profileName: null,
      secret: 'sealed',
      service: 'prime',
      status: 'ok',
      total: null,
      userAgent: null,
      userId: USER_ID,
      via: 'extension',
    });
    expect(await status()).toMatchObject({ parts: { history: true } });
  });

  it('keeps the row open for existing members without connected apps and hides it once dismissed or connected', async () => {
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
    seedUser({
      createdAt: new Date(NOW - 31 * DAY).toISOString(),
      username: 'alice',
    });
    expect(await status()).toMatchObject({
      doneCount: 1,
      hidden: false,
      parts: { ...NONE, username: true },
    });

    // An existing member who already connected a service before welcome stays hidden
    db.seed('WebhookTokens', [plexToken]);
    expect(await status()).toMatchObject({
      hidden: true,
      parts: { history: true },
    });
  });

  it('hides the row once dismissed without connecting apps', async () => {
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
    newUser();
    const response = await welcome({ dismissed: true });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ welcomeDismissedAt: NOW });
    expect(await status()).toMatchObject({ doneCount: 0, hidden: true });
  });
});

describe('Welcome stamps', () => {
  it('stamps when the welcome was seen, once', async () => {
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
    newUser();
    const first = await welcome({ seen: true });
    expect(first.status).toBe(200);
    expect(await first.json()).toEqual({ welcomeSeenAt: NOW });

    vi.setSystemTime(NOW + DAY);
    expect(await (await welcome({ seen: true })).json()).toEqual({
      welcomeSeenAt: NOW,
    });
    expect(await status()).toMatchObject({ welcomeSeen: true });
  });

  it('counts keeping the generated username as choosing it', async () => {
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
    newUser();
    const response = await welcome({ usernameChosen: true });
    expect(await response.json()).toEqual({ usernameChosenAt: NOW });
    expect(await status()).toMatchObject({
      parts: { username: true },
      welcomeSeen: false,
    });
  });

  it('counts a username change as choosing it', async () => {
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
    newUser();
    const response = await request('/me', {
      as: USER_ID,
      body: { username: 'quiet-reader' },
      method: 'PUT',
    });
    expect(response.status).toBe(200);
    expect(await status()).toMatchObject({ parts: { username: true } });
  });

  it('refuses an empty or unknown stamp', async () => {
    newUser();
    expect((await welcome({})).status).toBe(400);
    expect((await welcome({ seen: false })).status).toBe(400);
    expect((await welcome({ seen: true, welcomeSeenAt: 1 })).status).toBe(400);
  });
});
