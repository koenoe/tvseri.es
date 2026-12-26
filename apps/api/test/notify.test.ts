import { marshall } from '@aws-sdk/util-dynamodb';
import {
  NotificationSettingsSchema,
  type RegisterDevice,
} from '@tvseri.es/schemas';
import * as v from 'valibot';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { handler as followStream } from '@/lambdas/follow';
import { handler as clock } from '@/lambdas/notify';
import {
  addEvent,
  type Device,
  dueMembers,
  notificationKeysOf,
} from '@/lib/db/notifications';
import { runClock } from '@/lib/notify/clock';
import type { Message } from '@/lib/notify/plan';
import type { Sender } from '@/lib/notify/sender';

import { db } from './db';
import { onTmdb } from './fakeHttp';
import { fakeShow } from './fixtures/tmdb';
import { personId, seedFollow, seedRollups } from './follows';
import { listItem, seedWatched, tmdbEpisode } from './library';
import { request } from './request';
import { OTHER_USER_ID, seedUser, USER_ID } from './seed';

/**
 * The clock from a phone's first registration to what reaches it, with the
 * real store and readers and only Apple faked: what goes out, when, and
 * never twice.
 */
const PHONE: RegisterDevice = {
  environment: 'production',
  timeZone: 'Europe/London',
  token: 'a'.repeat(64),
};

type Sent = Readonly<{
  badge?: number;
  device: Device;
  message: Message;
}>;
let sent: Sent[] = [];
let outcome: Awaited<ReturnType<Sender['send']>> = 'sent';
const sender: Sender = {
  close: async () => {},
  send: async (device, message, badge) => {
    sent.push({ badge, device, message });
    return outcome;
  },
};

const at = (time: string) => vi.setSystemTime(new Date(time));

/** One minute of the clock */
const tick = async (time?: string) => {
  if (time) at(time);
  const { failed } = await runClock(Date.now(), sender, () => true);
  expect(failed).toEqual([]);
};

const words = () =>
  sent.map(({ message }) => `${message.words.title} / ${message.words.body}`);

const register = async (as = USER_ID, phone: Partial<RegisterDevice> = {}) => {
  const response = await request('/me/devices', {
    as,
    body: { ...PHONE, ...phone },
    method: 'PUT',
  });
  expect(response.status).toBe(204);
};

/** Follows as the table's stream tells it */
const follow = async (name: string) => {
  const id = personId(name);
  seedUser({ id, username: name });
  seedFollow(id, USER_ID, Date.now());
  const item = db
    .dump('Follow')
    .find((row) => row.pk === `FOLLOW#${id}#${USER_ID}`);
  await followStream({
    Records: [
      {
        dynamodb: { NewImage: marshall(item) as never },
        eventName: 'INSERT',
      },
    ],
  });
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  at('2026-12-14T12:00:00Z');
  sent = [];
  outcome = 'sent';
  seedUser({ id: USER_ID });
  seedUser({ id: OTHER_USER_ID });
});

/** Season 1 seen; Season 2 weekly on Netflix from December 15 */
const seedStick = async () => {
  fakeShow({
    extra: {
      last_episode_to_air: tmdbEpisode(1, 2, '2025-01-08'),
      networks: [{ id: 213, name: 'Netflix' }],
      next_episode_to_air: tmdbEpisode(2, 1, '2026-12-15'),
    },
    id: 1,
    name: 'Stick',
    seasons: [
      { airDate: '2025-01-01', episodes: 2 },
      { airDate: '2026-12-15', episodes: 3, finale: true },
    ],
    status: 'Returning Series',
  });
  seedWatched(USER_ID, 1, [
    [1, 1],
    [1, 2],
  ]);
  db.seed('Lists', [listItem(USER_ID, 'WATCHED', 1, 1)]);
  await seedRollups(USER_ID);
};

describe('a follower', () => {
  it('is told within the minute, once, also after following again', async () => {
    await register();
    await tick();
    expect(sent).toEqual([]);

    await follow('mara');
    await tick('2026-12-14T12:01:00Z');
    expect(words()).toEqual(['mara follows you / ']);
    expect(sent[0]?.message.data).toEqual({
      kind: 'followers',
      open: { screen: 'member', username: 'mara' },
    });

    await follow('mara');
    await tick('2026-12-14T12:02:00Z');
    expect(sent).toHaveLength(1);
  });

  it('waits for the morning at night, with whoever else came', async () => {
    await register();
    at('2026-12-14T23:30:00Z');
    await follow('mara');
    at('2026-12-14T23:30:30Z');
    await follow('juno');
    await tick('2026-12-14T23:31:00Z');
    expect(sent).toEqual([]);
    await tick('2026-12-15T09:00:00Z');
    expect(words()).toEqual(['mara and juno follow you / ']);
  });

  it('keeps nothing for a member without a phone', async () => {
    await follow('mara');
    expect(db.dump('Notifications')).toEqual([]);
  });

  it('is not told to a member who stopped them', async () => {
    await register();
    await request('/me/notifications/followers', {
      as: USER_ID,
      body: { on: false },
      method: 'PUT',
    });
    await follow('mara');
    await tick('2026-12-14T12:01:00Z');
    expect(sent).toEqual([]);
  });
});

describe('a season that starts', () => {
  it('is told at 18:00 the day it is out, once, on every phone', async () => {
    await seedStick();
    await register();
    await register(USER_ID, { token: 'b'.repeat(64) });
    await tick();
    await tick('2026-12-15T09:00:00Z');
    expect(sent).toEqual([]);
    await tick('2026-12-15T17:59:00Z');
    expect(sent).toEqual([]);

    at('2026-12-15T18:00:00Z');
    await Promise.all([tick(), tick()]);
    expect(words()).toEqual([
      'Stick is back / Season 2 has started, every Tuesday until December 29.',
      'Stick is back / Season 2 has started, every Tuesday until December 29.',
    ]);
    expect(new Set(sent.map(({ device }) => device.token)).size).toBe(2);
    expect(sent[0]?.message.data.open).toEqual({
      screen: 'series',
      seriesId: 1,
    });
    await tick('2026-12-15T18:01:00Z');
    expect(sent).toHaveLength(2);
  });

  it('is on the page as what they would get next', async () => {
    await seedStick();
    const response = await request('/me/notifications', { as: USER_ID });
    const settings = v.parse(NotificationSettingsSchema, await response.json());
    expect(settings.off).toEqual([]);
    expect(settings.next.seasons).toMatchObject({
      at: Date.parse('2026-12-15T18:00:00Z'),
      season: 2,
      title: 'Stick',
      what: 'starts',
    });
  });
});

describe('the page', () => {
  const pageOf = async () => {
    const response = await request('/me/notifications', { as: USER_ID });
    return v.parse(NotificationSettingsSchema, await response.json());
  };

  /** Three of five seen, the fourth on December 17 */
  const seedAiring = (extra: Record<string, unknown> = {}) => {
    fakeShow({
      extra: {
        backdrop_path: '/b2.jpg',
        last_episode_to_air: tmdbEpisode(1, 3, '2026-12-10'),
        networks: [{ id: 213, name: 'Netflix' }],
        next_episode_to_air: tmdbEpisode(1, 4, '2026-12-17'),
      },
      id: 2,
      seasons: [{ airDate: '2026-11-26', episodes: 5 }],
      status: 'Returning Series',
      ...extra,
    });
    seedWatched(USER_ID, 2, [
      [1, 1],
      [1, 2],
      [1, 3],
    ]);
  };

  /** All out, with `left` of its twelve to go */
  const seedNearlyDone = (id: number, left: number, status = 'Ended') => {
    fakeShow({
      extra: { backdrop_path: `/b${id}.jpg` },
      id,
      seasons: [
        { airDate: '2024-01-01', episodes: 6 },
        { airDate: '2025-01-01', episodes: 6 },
      ],
      status,
    });
    seedWatched(
      USER_ID,
      id,
      Array.from({ length: 12 - left }, (_, index) =>
        index < 6 ? ([1, index + 1] as const) : ([2, index - 5] as const),
      ),
    );
  };

  it('has the next episode by its code and still, and how far the nearest finish is', async () => {
    seedAiring();
    seedNearlyDone(3, 1);
    db.seed('Lists', [
      listItem(USER_ID, 'IN_PROGRESS', 2, 2),
      listItem(USER_ID, 'IN_PROGRESS', 3, 1),
    ]);
    await seedRollups(USER_ID);
    const { next } = await pageOf();
    expect(next.episodes).toMatchObject({
      episode: 4,
      image: 'https://image.tmdb.org/t/p/w454_and_h254_bestv2/still-1-4.jpg',
      season: 1,
      seriesId: 2,
    });
    expect(next.finished).toMatchObject({ left: 1, seriesId: 3, total: 12 });
  });

  it('shows the series where the episode has no still yet', async () => {
    seedAiring();
    onTmdb('/tv/2/season/1', {
      episodes: [
        {
          air_date: '2026-12-17',
          episode_number: 4,
          id: 4,
          name: 'Episode 4',
          season_number: 1,
          still_path: null,
        },
      ],
      id: 201,
      season_number: 1,
    });
    db.seed('Lists', [listItem(USER_ID, 'IN_PROGRESS', 2)]);
    await seedRollups(USER_ID);
    expect((await pageOf()).next.episodes?.image).toMatch(/\/b2\.jpg$/);
  });

  it('shows its poster where the series has no wide picture either', async () => {
    seedAiring({
      extra: {
        last_episode_to_air: tmdbEpisode(1, 3, '2026-12-10'),
        networks: [{ id: 213, name: 'Netflix' }],
        next_episode_to_air: tmdbEpisode(1, 4, '2026-12-17'),
      },
    });
    onTmdb('/tv/2/season/1', { episodes: [tmdbEpisode(1, 4, '2026-12-17')] });
    db.seed('Lists', [listItem(USER_ID, 'IN_PROGRESS', 2)]);
    await seedRollups(USER_ID);
    expect((await pageOf()).next.episodes?.image).toMatch(/\/poster-2\.jpg$/);
  });

  it('has the last two they finished, and the series they follow that no row is about', async () => {
    seedNearlyDone(3, 1);
    seedNearlyDone(4, 2);
    seedNearlyDone(5, 3, 'Returning Series');
    db.seed('Lists', [
      listItem(USER_ID, 'IN_PROGRESS', 3, 3),
      listItem(USER_ID, 'IN_PROGRESS', 4, 2),
      listItem(USER_ID, 'IN_PROGRESS', 5, 1),
      listItem(USER_ID, 'WATCHED', 6, 10),
      listItem(USER_ID, 'WATCHED', 7, 30),
      listItem(USER_ID, 'WATCHED', 8, 20),
    ]);
    await seedRollups(USER_ID);
    const { art } = await pageOf();
    expect(art.finished.map((image) => image.split('/').at(-1))).toEqual([
      'p7.jpg',
      'p8.jpg',
    ]);
    expect(
      art.followed.map(({ backdropImage, posterImage }) => [
        backdropImage.split('/').at(-1),
        posterImage.split('/').at(-1),
      ]),
    ).toEqual([
      ['b5.jpg', 'poster-5.jpg'],
      ['b4.jpg', 'poster-4.jpg'],
    ]);
  });

  it('has nothing of theirs to show a new member', async () => {
    const { art, next } = await pageOf();
    expect(art).toEqual({ finished: [], followed: [] });
    expect(next).toEqual({
      episodes: null,
      finished: null,
      followers: null,
      seasons: null,
      syncs: { running: [], stopped: [] },
    });
  });
});

describe('a sync that stopped', () => {
  const connect = (status: 'ok' | 'signed-out') =>
    db.seed('Connections', [
      {
        createdAt: Date.parse('2026-11-01T12:00:00Z'),
        lastSyncedAt: Date.parse('2026-12-14T03:00:00Z'),
        pk: `USER#${USER_ID}`,
        profileId: 'p',
        profileName: 'Profile',
        service: 'netflix',
        sk: 'SERVICE#netflix',
        status,
        userId: USER_ID,
      },
    ]);

  const mornings = async (from: string, days: number) => {
    for (let day = 0; day < days; day++) {
      await tick(
        new Date(
          Date.parse(`${from}T09:00:00Z`) + day * 86_400_000,
        ).toISOString(),
      );
    }
  };

  it('is told that morning with a 1 on the icon, on day 3 and after 2 weeks, then that it is back', async () => {
    connect('ok');
    await register();
    await tick();
    connect('signed-out');
    await mornings('2026-12-15', 30);
    expect(words()).toEqual([
      'Netflix signed you out / What you watch there isn’t counted until you sign in again.',
      '3 days without Netflix / Sign in again and we’ll fill in what you missed.',
      'Netflix is still off / This is the last reminder. You’ll find it in Connected apps.',
    ]);
    expect(sent.map(({ badge }) => badge)).toEqual([1, 1, 1]);
    expect(sent[0]?.message.data).toEqual({
      kind: 'syncs',
      open: { screen: 'connection', service: 'netflix' },
    });

    sent = [];
    connect('ok');
    await addEvent(
      USER_ID,
      'netflix#run',
      {
        episodes: 7,
        kind: 'sync-back',
        nightly: false,
        service: 'netflix',
        since: Date.parse('2026-12-14T03:00:00Z'),
      },
      Date.now(),
    );
    await tick('2027-01-13T12:00:00Z');
    expect(words()).toEqual([
      'Netflix is back / 7 episodes filled in since December 15.',
    ]);
    expect(sent[0]?.badge).toBe(0);
  });
});

describe('a first sync', () => {
  it('says what came in, whatever they stopped', async () => {
    fakeShow({
      id: 5,
      name: 'Dark',
      seasons: [{ airDate: '2020-01-01', episodes: 2 }],
    });
    fakeShow({
      id: 6,
      name: 'Wednesday',
      seasons: [{ airDate: '2022-01-01', episodes: 2 }],
    });
    seedWatched(USER_ID, 5, [[1, 1]], '2020-02-01T20:00:00Z');
    seedWatched(USER_ID, 6, [[1, 1]], '2022-02-01T20:00:00Z');
    db.seed(
      'Watched',
      (db.dump('Watched') as Array<Record<string, unknown>>).map((item) => ({
        ...item,
        source: 'netflix-sync',
      })),
    );
    await register();
    await addEvent(
      USER_ID,
      'netflix#run',
      {
        episodes: 148,
        kind: 'first-sync',
        seriesIds: [5, 6],
        service: 'netflix',
      },
      Date.now(),
    );
    await tick('2026-12-14T12:01:00Z');
    expect(words()).toEqual([
      'Netflix is in / 148 episodes, from Dark to Wednesday.',
    ]);
    expect(sent[0]?.message.data).toEqual({
      open: { screen: 'connection', service: 'netflix' },
    });
  });
});

describe('a phone', () => {
  it('belongs to whoever is signed in on it', async () => {
    await register(OTHER_USER_ID);
    await register(USER_ID);
    await follow('mara');
    await addEvent(
      OTHER_USER_ID,
      'x',
      { followerId: USER_ID, kind: 'follower' },
      Date.now(),
    );
    seedFollow(USER_ID, OTHER_USER_ID, 1);
    await tick('2026-12-14T12:01:00Z');
    expect(words()).toEqual(['mara follows you / ']);
  });

  it('is forgotten once Apple says the app is gone, and the clock stops', async () => {
    await register();
    await follow('mara');
    outcome = 'gone';
    await tick('2026-12-14T12:01:00Z');
    expect(sent).toHaveLength(1);
    await tick('2026-12-15T09:00:00Z');
    expect(await dueMembers(Date.parse('2027-12-15T09:00:00Z'))).toEqual([]);
  });

  it('hears nothing after signing out', async () => {
    await register();
    await request('/me/devices/remove', {
      as: USER_ID,
      body: { token: PHONE.token },
      method: 'POST',
    });
    await follow('mara');
    await tick('2026-12-14T12:01:00Z');
    expect(sent).toEqual([]);
  });

  it('leaves nothing behind with its account', async () => {
    await register();
    await follow('mara');
    const keys = await notificationKeysOf(USER_ID);
    expect(keys).toHaveLength(db.dump('Notifications').length);
  });

  it('is refused without a token that can be one', async () => {
    const response = await request('/me/devices', {
      as: USER_ID,
      body: { ...PHONE, token: 'nope' },
      method: 'PUT',
    });
    expect(response.status).toBe(400);
  });

  it('is written once a day at most, however often the app is opened', async () => {
    await register();
    const before = db.dump('Notifications');
    at('2026-12-14T15:00:00Z');
    await register();
    expect(db.dump('Notifications')).toEqual(before);
  });
});

describe('a member who can’t be read', () => {
  it('is tried again, and holds up nobody', async () => {
    await register();
    await register(OTHER_USER_ID, { token: 'b'.repeat(64) });
    await follow('mara');
    db.seed('Follow', [
      {
        createdAt: 1,
        followerId: personId('mara'),
        followingId: OTHER_USER_ID,
        pk: `FOLLOW#${personId('mara')}#${OTHER_USER_ID}`,
        sk: `FOLLOW#${personId('mara')}#${OTHER_USER_ID}`,
      },
    ]);
    await addEvent(
      OTHER_USER_ID,
      personId('mara'),
      { followerId: personId('mara'), kind: 'follower' },
      Date.now(),
    );
    const failing: Sender = {
      ...sender,
      send: (device, ...rest) =>
        device.token === PHONE.token
          ? Promise.reject(new Error('no network'))
          : sender.send(device, ...rest),
    };
    at('2026-12-14T12:01:00Z');
    const { due, failed } = await runClock(Date.now(), failing, () => true);
    expect([due, failed.length]).toEqual([2, 1]);
    expect(words()).toEqual(['mara follows you / ']);
  });
});

describe('without the push key', () => {
  it('does nothing', async () => {
    await register();
    await follow('mara');
    const before = db.dump('Notifications');
    await clock({}, { getRemainingTimeInMillis: () => 100_000 } as never);
    expect(db.dump('Notifications')).toEqual(before);
  });
});
