import { beforeEach, describe, expect, it, vi } from 'vitest';

import { saveConnection } from '@/lib/db/connections';
import { findUser, stampWelcome } from '@/lib/db/user';

import { db } from './db';
import { measureReads } from './readUnits';
import { request } from './request';
import { seedUser, USER_ID } from './seed';

const DAY = 86_400_000;
/** After renames began stamping `usernameChosenAt` (13 Dec 2026) */
const NOW = Date.UTC(2026, 11, 20, 12);
/** Before it: a handle of their own was chosen by a rename nothing stamped */
const LEGACY = '2025-06-01T00:00:00.000Z';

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

const stopped = (id: number) => ({
  paused: 'stop',
  pausedAt: NOW,
  pk: `USER#${USER_ID}`,
  seriesId: id,
  sk: `PREF#SERIES#${id}`,
  stoppedAt: { at: NOW, code: 'S01E05' },
});

const plexToken = {
  createdAt: new Date(NOW).toISOString(),
  gsi1pk: `USER#${USER_ID}#TYPE#plex`,
  pk: 'TOKEN#abcdefabcdefabcdefabcdef',
  token: 'abcdefabcdefabcdefabcdef',
  type: 'plex',
  userId: USER_ID,
};

const connect = (service: 'netflix' | 'prime') =>
  saveConnection({
    createdAt: NOW - DAY,
    lastSyncedAt: null,
    latestEpisodeTitle: null,
    latestTitle: null,
    latestWatchedAt: null,
    profileId: 'PROFILE',
    profileName: null,
    secret: 'sealed',
    service,
    status: 'ok',
    total: null,
    userAgent: null,
    userId: USER_ID,
    via: 'extension',
  });

const NONE = {
  history: false,
  services: false,
  username: false,
  watched: false,
  watching: false,
};

/** As sign-up makes one now: a generated handle */
const newUser = (overrides: Readonly<Record<string, unknown>> = {}) =>
  seedUser({
    createdAt: new Date(NOW - DAY).toISOString(),
    username: 'calm-otter-412',
    ...overrides,
  });

describe('Setup status', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
  });

  it('starts at 0 of 5 for a new member who has not seen the welcome', async () => {
    newUser();
    expect(await status()).toEqual({
      doneCount: 0,
      hidden: false,
      parts: NONE,
      welcomeSeen: false,
    });
  });

  it('counts every part it can see while nothing is connected', async () => {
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
  });

  // Owner decision 16 Dec: each series counts once, by its shelf. Seen it
  // all on a series still running lands on Up to date, which is Watched's
  it('counts Up to date as watched only', async () => {
    newUser();
    db.seed('Lists', [listItem('UP_TO_DATE', 1)]);
    expect(await status()).toMatchObject({
      parts: { watched: true, watching: false },
    });
  });

  it('counts In progress as watching only', async () => {
    newUser();
    db.seed('Lists', [listItem('IN_PROGRESS', 1)]);
    expect(await status()).toMatchObject({
      parts: { watched: false, watching: true },
    });
  });

  // Owner decision 16 Dec: a partial watch picked on Watched is history.
  // It lands Stopped, still on the In progress list, and counts on Watched
  it('counts a stopped series as watched only, whatever list holds it', async () => {
    newUser();
    db.seed('Lists', [listItem('IN_PROGRESS', 1), stopped(1)]);
    expect(await status()).toMatchObject({
      parts: { watched: true, watching: false },
    });
  });

  it('counts the watchlist as watching', async () => {
    newUser();
    db.seed('Lists', [listItem('WATCHLIST', 1)]);
    expect(await status()).toMatchObject({
      parts: { watched: false, watching: true },
    });
  });

  // Owner decision 15 Dec: only a sync or Plex is a history that keeps itself
  it('shows an old account with an import and no sync, its history not done', async () => {
    seedUser({
      createdAt: LEGACY,
      lastImport: { createdAt: NOW - 400 * DAY, importId: 'x', written: 10 },
      username: 'alice',
      welcomeSeenAt: NOW - DAY,
    });
    expect(await status()).toMatchObject({
      hidden: false,
      parts: { ...NONE, username: true },
    });
  });

  it('hides once Plex is connected', async () => {
    newUser();
    db.seed('WebhookTokens', [plexToken]);
    expect(await status()).toMatchObject({
      hidden: true,
      parts: { history: true },
    });
  });

  it('hides once a streaming service is connected, later on too', async () => {
    newUser();
    expect(await status()).toMatchObject({ hidden: false });
    await connect('prime');
    expect(await status()).toMatchObject({
      hidden: true,
      parts: { history: true },
    });
  });

  // Owner rule 16 Dec: connected means hidden for good, a disconnect too
  it('stays hidden with its history done once the first app is stamped', async () => {
    newUser({ appConnectedAt: NOW - DAY });
    expect(await status()).toMatchObject({
      hidden: true,
      parts: { history: true },
    });
  });

  // A member who connected before the stamp existed gets it on the way out
  it('stays hidden after disconnecting a service connected before the stamp', async () => {
    newUser();
    await connect('prime');
    const response = await request('/me/connections/prime', {
      as: USER_ID,
      method: 'DELETE',
    });
    expect(response.status).toBe(204);
    expect(await status()).toMatchObject({
      hidden: true,
      parts: { history: true },
    });
  });

  it('stays open after a disconnect that removed nothing', async () => {
    newUser();
    await request('/me/connections/prime', { as: USER_ID, method: 'DELETE' });
    await request('/webhook/type/plex', { as: USER_ID, method: 'DELETE' });
    expect(await status()).toMatchObject({
      hidden: false,
      parts: { history: false },
    });
  });

  it('hides for good once dismissed', async () => {
    newUser();
    const response = await welcome({ dismissed: true });
    expect(response.status).toBe(200);
    vi.setSystemTime(NOW + 3 * 365 * DAY);
    expect(await status()).toMatchObject({ hidden: true });
  });

  // Home's setup card closed, then Undo in its toast (`passes-spec` §1.9)
  it('comes back when the dismissal is undone, and a later dismissal stamps again', async () => {
    newUser();
    await welcome({ dismissed: true });
    const undone = await welcome({ dismissed: false });
    expect(undone.status).toBe(200);
    expect((await undone.json()).welcomeDismissedAt).toBeUndefined();
    expect(await status()).toMatchObject({ hidden: false });
    vi.setSystemTime(NOW + DAY);
    expect(
      (await (await welcome({ dismissed: true })).json()).welcomeDismissedAt,
    ).toBe(NOW + DAY);
  });

  describe('reads', () => {
    /**
     * The read commands a setup request sends: the auth middleware's own read
     * of the user is the GetItem; never a BatchGetItem per service
     */
    const readsOf = async () => {
      const { report } = await measureReads(() => status());
      const { BatchGetItemCommand, GetItemCommand, QueryCommand } =
        report.commands;
      return { BatchGetItemCommand, GetItemCommand, QueryCommand };
    };
    const reads = (queries: number) => ({
      BatchGetItemCommand: undefined,
      GetItemCommand: 1,
      QueryCommand: queries === 0 ? undefined : queries,
    });

    it('nothing past the session once dismissed', async () => {
      newUser({ welcomeDismissedAt: NOW - DAY });
      await connect('netflix');
      expect(await readsOf()).toEqual(reads(0));
    });

    it('nothing past the session once an app was connected', async () => {
      newUser({ appConnectedAt: NOW - DAY });
      expect(await readsOf()).toEqual(reads(0));
    });

    // One Query on the connections whatever their number, Plex beside it,
    // and no list read once either says connected
    it('only the connections and Plex when connected', async () => {
      newUser();
      await connect('netflix');
      await connect('prime');
      expect(await readsOf()).toEqual(reads(2));
    });

    // The Library's own read: its lists and its prefs (a stop is a pref)
    it('then the library when nothing is connected', async () => {
      newUser();
      expect(await readsOf()).toEqual(reads(2 + 2));
    });
  });
});

describe('The username part', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
  });

  // The bug: the iOS app stamps "seen" when Finish setting up opens the
  // welcome, which turned an older member's own handle back to not done
  it('stays done for an older member with their own handle once the welcome is seen', async () => {
    seedUser({ createdAt: LEGACY, username: 'alice' });
    expect(await status()).toMatchObject({ parts: { username: true } });
    expect((await welcome({ seen: true })).status).toBe(200);
    expect(await status()).toMatchObject({
      parts: { username: true },
      welcomeSeen: true,
    });
  });

  it('is not done for an older member who still has the generated handle', async () => {
    seedUser({ createdAt: LEGACY, username: 'brave-heron-118' });
    expect(await status()).toMatchObject({ parts: { username: false } });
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

  // DynamoDB refuses an empty SET: nothing done is a read of the stamps
  it('stamps nothing for nothing done and answers the stamps stored', async () => {
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
    newUser();
    await welcome({ seen: true });
    const from = db.calls.length;

    expect(await stampWelcome(USER_ID, {}, NOW + DAY)).toEqual({
      welcomeSeenAt: NOW,
    });
    expect(
      db.calls
        .slice(from)
        .some((command) => command.constructor.name === 'UpdateItemCommand'),
    ).toBe(false);
    expect(await stampWelcome('gone', {}, NOW)).toBeNull();
  });

  it('stamps when Home’s “first sync done” was closed, each time anew: a later one shows again', async () => {
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
    newUser();
    expect((await welcome({ firstSyncClosed: true })).status).toBe(200);
    expect((await findUser({ userId: USER_ID }))?.firstSyncClosedAt).toBe(NOW);
    vi.setSystemTime(NOW + DAY);
    await welcome({ firstSyncClosed: true });
    expect((await findUser({ userId: USER_ID }))?.firstSyncClosedAt).toBe(
      NOW + DAY,
    );
  });

  // The app's /api/app/me/welcome words its answer from this: an earlier
  // stamp left out would read as never done
  it('answers with every stamp stored, not only the one just made', async () => {
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
    newUser();
    await welcome({ usernameChosen: true });
    vi.setSystemTime(NOW + DAY);
    expect(await (await welcome({ seen: true })).json()).toEqual({
      usernameChosenAt: NOW,
      welcomeSeenAt: NOW + DAY,
    });
    vi.setSystemTime(NOW + 2 * DAY);
    expect(await (await welcome({ dismissed: true })).json()).toEqual({
      usernameChosenAt: NOW,
      welcomeDismissedAt: NOW + 2 * DAY,
      welcomeSeenAt: NOW + DAY,
    });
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
