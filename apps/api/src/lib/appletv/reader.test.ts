import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type {
  HistoryPage,
  HistorySession,
  PageCursor,
  PageRead,
  ReadFailure,
} from '@/lib/connections/reader';

import {
  APPLE_TV_PLUS_CHANNEL,
  addEpisodes,
  episodeOf,
  FAKE_DEVELOPER_TOKEN,
  FAKE_MEMBER_TOKEN,
  FAKE_UTSK,
  type FakeApple,
  fakeApple,
  fakeFetch,
  IPLAYER_CHANNEL,
  pageWith,
  played,
} from '../../../test/fakeApple';
import { readRun } from '../../../test/syncCutoff';
import { appleTvReader } from './reader';

vi.mock('@tvseri.es/utils', async (original) => ({
  ...(await original<typeof import('@tvseri.es/utils')>()),
  sleep: async () => {},
}));
vi.mock('@/lib/connections/pace', () => ({
  createPacer: () => async () => {},
}));

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const T0 = Date.parse('2026-11-01T20:00:00Z');

const TED = { id: 'umc.cmc.ted', title: 'Ted Lasso' };
const MANKIND = { id: 'umc.cmc.mankind', title: 'For All Mankind' };
const LIGHTS = { id: 'umc.cmc.lights', title: 'Blue Lights' };

const jar = (value = FAKE_MEMBER_TOKEN, domain = 'tv.apple.com') => [
  {
    domain,
    expiresDate: null,
    httpOnly: false,
    name: 'media-user-token',
    path: '/',
    sameSite: 'none',
    secure: true,
    value,
  },
  {
    domain: 'tv.apple.com',
    expiresDate: null,
    httpOnly: false,
    name: 'itua',
    path: '/',
    sameSite: null,
    secure: true,
    value: 'GB',
  },
];

let apple: FakeApple;

beforeEach(() => {
  apple = fakeApple();
  vi.stubGlobal('fetch', vi.fn(fakeFetch(apple)));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const openSession = async (): Promise<HistorySession> => {
  const opened = await appleTvReader.open(FAKE_MEMBER_TOKEN, 'default');
  if (!opened.ok) {
    throw new Error(`not opened: ${opened.reason}`);
  }
  return opened.session;
};

const pageOf = (read: PageRead | ReadFailure): HistoryPage => {
  if (!read.ok || 'walking' in read) {
    throw new Error(`no page: ${JSON.stringify(read)}`);
  }
  return read.page;
};

/** Every page the sync would read, until the end */
const readAll = async (session: HistorySession) => {
  const pages: HistoryPage[] = [];
  let from: PageCursor | null | undefined;
  for (let page = 0; page < 50; page += 1) {
    const read = await session.readPage(page, { from, hasTime: () => true });
    const read_ = pageOf(read);
    pages.push(read_);
    if (read_.entries.length === 0 && !read_.more) {
      return pages;
    }
    from = read.ok && 'next' in read ? read.next : undefined;
  }
  throw new Error('no end');
};

const keysOf = (pages: ReadonlyArray<HistoryPage>) =>
  pages.flatMap((page) => page.entries.map((entry) => entry.key));

describe('link', () => {
  it('stores only the member’s token, with no profile, and the newest Apple TV+ play', async () => {
    addEpisodes(apple, [
      episodeOf(
        'lights-4-6',
        LIGHTS,
        4,
        6,
        played(T0, { channelId: IPLAYER_CHANNEL }),
      ),
      episodeOf('ted-4-10', TED, 4, 10, played(T0 - HOUR)),
    ]);
    apple.shelf = ['lights-4-6', 'ted-4-10'];
    const linked = await appleTvReader.link(jar());
    expect(linked).toEqual({
      latest: {
        episodeTitle: 'Episode 10',
        title: 'Ted Lasso',
        watchedAt: T0 - HOUR,
      },
      ok: true,
      profileId: 'default',
      profileName: null,
      secret: FAKE_MEMBER_TOKEN,
      total: null,
    });
  });

  it('is signed out without the token cookie', async () => {
    expect(await appleTvReader.link(jar().slice(1))).toEqual({
      ok: false,
      reason: 'signed-out',
    });
  });

  it('is signed out when Apple refuses the token, though its shelf would read as an empty history', async () => {
    addEpisodes(apple, [episodeOf('ted-4-10', TED, 4, 10, played(T0))]);
    apple.shelf = ['ted-4-10'];
    expect(await appleTvReader.link(jar('expired-token'))).toEqual({
      ok: false,
      reason: 'signed-out',
    });
  });

  it('links with no overview when the shelf can’t be read', async () => {
    apple.down.add('shelf');
    expect(await appleTvReader.link(jar())).toMatchObject({
      latest: null,
      ok: true,
    });
  });

  it('reads the developer token and parameters from Apple’s public page, sending no cookies', async () => {
    await appleTvReader.link(jar());
    const settings = apple.requests.find(({ url }) =>
      url.pathname.endsWith('/user/settings'),
    );
    expect(settings?.headers.get('authorization')).toBe(
      `Bearer ${FAKE_DEVELOPER_TOKEN}`,
    );
    expect(settings?.headers.get('media-user-token')).toBe(FAKE_MEMBER_TOKEN);
    expect(settings?.headers.has('cookie')).toBe(false);
    // The signed-in check takes the page's parameters without utsk
    expect(settings?.url.searchParams.get('utsk')).toBeNull();
    expect(settings?.url.searchParams.get('sf')).toBe('143444');
    const shelf = apple.requests.find(({ url }) =>
      url.pathname.endsWith('PlayHistory'),
    );
    expect(shelf?.url.searchParams.get('utsk')).toBe(FAKE_UTSK);
  });
});

describe('open', () => {
  it('is signed out when Apple refuses the token', async () => {
    apple.token = 'another-token';
    expect(await appleTvReader.open(FAKE_MEMBER_TOKEN, 'default')).toEqual({
      ok: false,
      reason: 'signed-out',
    });
  });

  it('is unavailable while Apple is down', async () => {
    apple.down.add('settings');
    expect(await appleTvReader.open(FAKE_MEMBER_TOKEN, 'default')).toEqual({
      ok: false,
      reason: 'unavailable',
    });
  });

  it('is unavailable while the public page is down', async () => {
    apple.down.add('page');
    expect(await appleTvReader.open(FAKE_MEMBER_TOKEN, 'default')).toEqual({
      ok: false,
      reason: 'unavailable',
    });
  });

  // The page is the same for everyone: its refusal is a block on us
  it.each([401, 403])(
    'is a failed read, not signed out, when the public page answers %s',
    async (status) => {
      apple.refused.set('page', status);
      expect(await appleTvReader.open(FAKE_MEMBER_TOKEN, 'default')).toEqual({
        ok: false,
        reason: 'read-failed',
      });
    },
  );

  // Only the settings' 401 is Apple's word on the token
  it('is a failed read, not signed out, when Apple’s edge refuses the settings (403)', async () => {
    apple.refused.set('settings', 403);
    expect(await appleTvReader.open(FAKE_MEMBER_TOKEN, 'default')).toEqual({
      ok: false,
      reason: 'read-failed',
    });
  });

  it('is changed when the page no longer carries its bootstrap', async () => {
    apple.page = pageWith({ data: [] });
    expect(await appleTvReader.open(FAKE_MEMBER_TOKEN, 'default')).toEqual({
      ok: false,
      reason: 'changed',
    });
  });

  it('fails a stored secret that is no token', async () => {
    expect(await appleTvReader.open('', 'default')).toEqual({
      ok: false,
      reason: 'read-failed',
    });
  });
});

describe('a token Apple renews on a read', () => {
  const RENEWED = 'renewed-member-token';
  const renewedLine = `media-user-token=${RENEWED}; Path=/; Domain=.apple.com; Secure; HttpOnly`;

  beforeEach(() => {
    addEpisodes(apple, [episodeOf('ted-4-10', TED, 4, 10, played(T0))]);
    apple.shelf = ['ted-4-10'];
  });

  it('becomes the secret and signs the next call', async () => {
    const session = await openSession();
    apple.renewals.set('shelf', { line: renewedLine, token: RENEWED });
    // The flags call after the shelf only answers the renewed token
    const page = pageOf(
      await session.readPage(0, { from: null, hasTime: () => true }),
    );
    expect(keysOf([page])).toHaveLength(1);
    expect(session.secret).toBe(RENEWED);
    expect(apple.requests.at(-1)?.headers.get('media-user-token')).toBe(
      RENEWED,
    );
    expect(apple.requests.at(-1)?.headers.has('cookie')).toBe(false);
  });

  it('is stored by the link that saw it', async () => {
    apple.renewals.set('settings', { line: renewedLine, token: RENEWED });
    expect(await appleTvReader.link(jar())).toMatchObject({
      latest: { title: 'Ted Lasso' },
      ok: true,
      secret: RENEWED,
    });
  });

  // A deleted session is Apple signing the member out: the settings check says so
  it.each([
    ['Max-Age=0', 'media-user-token=; Max-Age=0; Path=/'],
    [
      'an Expires in the past',
      `media-user-token=${RENEWED}; Expires=Thu, 01 Jan 1970 00:00:00 GMT`,
    ],
    ['an empty value', 'media-user-token=; Path=/'],
  ])('is not taken from a deletion: %s', async (_, line) => {
    const session = await openSession();
    apple.renewals.set('shelf', { line });
    pageOf(await session.readPage(0, { from: null, hasTime: () => true }));
    expect(session.secret).toBe(FAKE_MEMBER_TOKEN);
    expect(apple.requests.at(-1)?.headers.get('media-user-token')).toBe(
      FAKE_MEMBER_TOKEN,
    );
  });

  it('leaves the secret as it was when no answer sets one', async () => {
    const session = await openSession();
    pageOf(await session.readPage(0, { from: null, hasTime: () => true }));
    expect(session.secret).toBe(FAKE_MEMBER_TOKEN);
  });
});

describe('the shelf', () => {
  // The settings vouched for the token when the run opened
  it.each([401, 403])(
    'is a failed read, not signed out, when the shelf answers %s',
    async (status) => {
      const session = await openSession();
      apple.refused.set('shelf', status);
      expect(await session.readPage(0, { hasTime: () => true })).toEqual({
        ok: false,
        reason: 'read-failed',
      });
    },
  );

  it('keeps Apple TV+ plays only, dated by their flags, films counted without a row', async () => {
    addEpisodes(apple, [
      episodeOf(
        'lights-4-6',
        LIGHTS,
        4,
        6,
        played(T0, { channelId: IPLAYER_CHANNEL }),
      ),
      episodeOf('ted-4-10', TED, 4, 10, played(T0 - HOUR)),
    ]);
    apple.films.set('film-1', {
      id: 'film-1',
      isWatched: true,
      playEvent: played(T0 - 2 * HOUR),
      title: 'Wolfs',
    });
    apple.shelf = ['lights-4-6', null, 'ted-4-10', 'film-1'];
    const session = await openSession();
    const page = pageOf(await session.readPage(0, { hasTime: () => true }));
    expect(page.entries).toEqual([
      {
        key: 'ted-4-10',
        row: {
          episode: 10,
          index: 1,
          season: 4,
          title: 'Ted Lasso',
          watchedAt: T0 - HOUR,
          watchProvider: 'Apple TV',
        },
        watchedAt: T0 - HOUR,
      },
      { key: 'film-1', row: null, watchedAt: T0 - 2 * HOUR },
    ]);
  });

  it('writes a hand mark as finished, flagged so it never moves the next sync’s start', async () => {
    addEpisodes(apple, [
      episodeOf(
        'mankind-1-1',
        MANKIND,
        1,
        1,
        played(T0, {
          bundleId: 'uwl-cache-builder MarkEpisodeAsWatchedEvent',
        }),
      ),
    ]);
    apple.shelf = ['mankind-1-1'];
    const session = await openSession();
    const page = pageOf(await session.readPage(0, { hasTime: () => true }));
    expect(page.entries).toEqual([
      expect.objectContaining({
        key: 'mankind-1-1',
        marked: true,
        watchedAt: T0,
      }),
    ]);
  });

  it('leaves out a play started but not watched', async () => {
    addEpisodes(apple, [
      episodeOf('ted-4-10', TED, 4, 10, played(T0, { isDone: false }), false),
    ]);
    apple.shelf = ['ted-4-10'];
    const session = await openSession();
    const page = pageOf(await session.readPage(0, { hasTime: () => true }));
    expect(page.entries).toEqual([]);
    expect(page.more).toBe(true);
  });

  describe('a reopened episode (watched, its last play unfinished)', () => {
    it('is finished, dated by the play after it on the shelf, never by the reopening', async () => {
      addEpisodes(apple, [
        episodeOf('ted-4-9', TED, 4, 9, played(T0)),
        // Finished between its neighbours, reopened a month later
        episodeOf(
          'ted-4-8',
          TED,
          4,
          8,
          played(T0 + 30 * DAY, { isDone: false }),
          true,
        ),
        episodeOf('ted-4-7', TED, 4, 7, played(T0 - DAY)),
      ]);
      apple.shelf = ['ted-4-9', 'ted-4-8', 'ted-4-7'];
      const session = await openSession();
      const page = pageOf(await session.readPage(0, { hasTime: () => true }));
      expect(
        page.entries.map(({ key, watchedAt }) => [key, watchedAt]),
      ).toEqual([
        ['ted-4-9', T0],
        ['ted-4-8', T0],
        ['ted-4-7', T0 - DAY],
      ]);
      expect(page.entries[1]).not.toHaveProperty('unfinished');
    });

    it('is dated by its reopening when that came before the play after it', async () => {
      addEpisodes(apple, [
        episodeOf('ted-3-1', TED, 3, 1, played(T0)),
        episodeOf(
          'ted-2-12',
          TED,
          2,
          12,
          played(T0 - HOUR, { isDone: false }),
          true,
        ),
        episodeOf('ted-2-11', TED, 2, 11, played(T0 - 10 * HOUR)),
      ]);
      apple.shelf = ['ted-3-1', 'ted-2-12', 'ted-2-11'];
      const session = await openSession();
      const page = pageOf(await session.readPage(0, { hasTime: () => true }));
      expect(page.entries[1]).toMatchObject({
        key: 'ted-2-12',
        watchedAt: T0 - HOUR,
      });
    });

    it('takes another service’s play as its neighbour', async () => {
      addEpisodes(apple, [
        episodeOf(
          'lights-4-6',
          LIGHTS,
          4,
          6,
          played(T0, { channelId: IPLAYER_CHANNEL }),
        ),
        episodeOf(
          'ted-4-8',
          TED,
          4,
          8,
          played(T0 + DAY, { isDone: false }),
          true,
        ),
      ]);
      apple.shelf = ['lights-4-6', 'ted-4-8'];
      const session = await openSession();
      const page = pageOf(await session.readPage(0, { hasTime: () => true }));
      expect(page.entries).toEqual([
        expect.objectContaining({ key: 'ted-4-8', watchedAt: T0 }),
      ]);
    });

    it('first on its page, is dated by the play before it', async () => {
      addEpisodes(apple, [
        episodeOf(
          'ted-4-8',
          TED,
          4,
          8,
          played(T0 + DAY, { isDone: false }),
          true,
        ),
        episodeOf('ted-4-7', TED, 4, 7, played(T0 - DAY)),
      ]);
      apple.shelf = ['ted-4-8', 'ted-4-7'];
      const session = await openSession();
      const page = pageOf(await session.readPage(0, { hasTime: () => true }));
      expect(page.entries[0]).toMatchObject({
        key: 'ted-4-8',
        watchedAt: T0 - DAY,
      });
    });

    it('is left out alone on its page: nothing dates it', async () => {
      addEpisodes(apple, [
        episodeOf(
          'ted-4-8',
          TED,
          4,
          8,
          played(T0 + DAY, { isDone: false }),
          true,
        ),
      ]);
      apple.shelf = ['ted-4-8'];
      const session = await openSession();
      const page = pageOf(await session.readPage(0, { hasTime: () => true }));
      expect(page.entries).toEqual([]);
    });
  });

  it('reads on with Apple’s own page token', async () => {
    const episodes = Array.from({ length: 25 }, (_, at) =>
      episodeOf(`ted-${at}`, TED, 1, at + 1, played(T0 - at * HOUR)),
    );
    addEpisodes(apple, episodes);
    apple.shelf = episodes.map(({ id }) => id);
    const session = await openSession();
    const first = await session.readPage(0, { hasTime: () => true });
    expect(first).toMatchObject({ next: { page: 1 }, ok: true });
    const next = first.ok && 'next' in first ? first.next : undefined;
    const second = pageOf(
      await session.readPage(1, { from: next, hasTime: () => true }),
    );
    expect(second.entries.map(({ key }) => key)).toEqual(
      episodes.slice(20).map(({ id }) => id),
    );
    const shelfReads = apple.requests.filter(({ url }) =>
      url.pathname.endsWith('PlayHistory'),
    );
    expect(shelfReads.at(-1)?.url.searchParams.get('nextToken')).toBe('20');
  });

  it('is changed without a shelf, or without flags', async () => {
    apple.bodies.set('shelf', { data: {} });
    const session = await openSession();
    expect(await session.readPage(0, { hasTime: () => true })).toEqual({
      ok: false,
      reason: 'changed',
    });
    addEpisodes(apple, [episodeOf('ted-4-10', TED, 4, 10, played(T0))]);
    apple.shelf = ['ted-4-10'];
    apple.bodies.delete('shelf');
    apple.bodies.set('flags', { data: {} });
    expect(await session.readPage(0, { hasTime: () => true })).toEqual({
      ok: false,
      reason: 'changed',
    });
  });

  it('is changed when none of a page’s flags are in the known shape, rather than read as nothing watched', async () => {
    addEpisodes(apple, [episodeOf('ted-4-10', TED, 4, 10, played(T0))]);
    apple.shelf = ['ted-4-10'];
    apple.bodies.set('flags', {
      data: {
        contentsPersonalizedFlags: {
          'ted-4-10': { info: { isWatched: true, lastPlayEvent: played(T0) } },
        },
      },
    });
    const session = await openSession();
    expect(await session.readPage(0, { hasTime: () => true })).toEqual({
      ok: false,
      reason: 'changed',
    });
  });

  it('counts an item Apple gives no flags for as left out', async () => {
    addEpisodes(apple, [episodeOf('ted-4-10', TED, 4, 10, played(T0))]);
    apple.films.set('film-1', {
      id: 'film-1',
      isWatched: true,
      playEvent: played(T0 - HOUR),
      title: 'Wolfs',
    });
    apple.shelf = ['ted-4-10', 'film-1'];
    apple.bodies.set('flags', {
      data: {
        contentsPersonalizedFlags: {
          'ted-4-10': { isWatched: true, lastPlayEvent: played(T0) },
        },
      },
    });
    const session = await openSession();
    const page = pageOf(await session.readPage(0, { hasTime: () => true }));
    expect(page.entries.map(({ key }) => key)).toEqual(['ted-4-10']);
    expect(page.invalid).toBe(1);
  });

  it('is unavailable while the flags are down', async () => {
    addEpisodes(apple, [episodeOf('ted-4-10', TED, 4, 10, played(T0))]);
    apple.shelf = ['ted-4-10'];
    apple.down.add('flags');
    const session = await openSession();
    expect(await session.readPage(0, { hasTime: () => true })).toMatchObject({
      ok: false,
      reason: 'unavailable',
    });
  });

  it('asks for the flags in batches of at most 100 ids', async () => {
    const episodes = Array.from({ length: 130 }, (_, at) =>
      episodeOf(`ted-${at}`, TED, 1, at + 1, played(T0 - at * HOUR)),
    );
    addEpisodes(apple, episodes);
    apple.shelf = episodes.map(({ id }) => id);
    const session = await openSession();
    await readAll(session);
    const batches = apple.requests
      .filter(({ url }) => url.pathname.endsWith('personalized-flags'))
      .map(({ url }) => (url.searchParams.get('ids') ?? '').split(',').length);
    expect(Math.max(...batches)).toBeLessThanOrEqual(100);
  });
});

describe('past the shelf', () => {
  /** A shelf back to T0 - 1 day, and older plays only a show's episodes hold */
  const seedOlder = () => {
    addEpisodes(apple, [
      episodeOf('mankind-5-2', MANKIND, 5, 2, played(T0)),
      episodeOf('mankind-5-1', MANKIND, 5, 1, played(T0 - DAY)),
      // Before the shelf's window: per-show reads only
      episodeOf('mankind-4-10', MANKIND, 4, 10, played(T0 - 100 * DAY)),
      episodeOf(
        'mankind-1-1',
        MANKIND,
        1,
        1,
        played(T0 - 900 * DAY, {
          bundleId: 'uwl-cache-builder MarkEpisodeAsWatchedEvent',
        }),
      ),
      episodeOf('mankind-4-9', MANKIND, 4, 9, played(T0 - 200 * DAY)),
      // Reopened off the shelf: no neighbours to date it
      episodeOf(
        'mankind-4-8',
        MANKIND,
        4,
        8,
        played(T0 - 150 * DAY, { isDone: false }),
        true,
      ),
      // Started, never watched
      episodeOf(
        'mankind-4-7',
        MANKIND,
        4,
        7,
        played(T0 - 160 * DAY, { isDone: false }),
        false,
      ),
      // Another channel's play of the same show
      episodeOf(
        'mankind-3-1',
        MANKIND,
        3,
        1,
        played(T0 - 300 * DAY, { channelId: IPLAYER_CHANNEL }),
      ),
      // Another service's show on the shelf: never read episode by episode
      episodeOf(
        'lights-4-6',
        LIGHTS,
        4,
        6,
        played(T0 - 2 * HOUR, { channelId: IPLAYER_CHANNEL }),
      ),
      episodeOf(
        'lights-1-1',
        LIGHTS,
        1,
        1,
        played(T0 - 400 * DAY, { channelId: APPLE_TV_PLUS_CHANNEL }),
      ),
    ]);
    apple.shelf = ['mankind-5-2', 'lights-4-6', 'mankind-5-1'];
  };

  it('reads every Apple TV+ show on the shelf for its older plays, newest first, then ends', async () => {
    seedOlder();
    const session = await openSession();
    const pages = await readAll(session);
    const entries = pages.flatMap((page) => page.entries);
    expect(entries.map(({ key, watchedAt }) => [key, watchedAt])).toEqual([
      ['mankind-5-2', T0],
      ['mankind-5-1', T0 - DAY],
      ['mankind-4-10', T0 - 100 * DAY],
      ['mankind-4-9', T0 - 200 * DAY],
      ['mankind-1-1', T0 - 900 * DAY],
    ]);
    expect(entries.at(-1)).toMatchObject({ marked: true });
    const shows = apple.requests
      .filter(({ url }) => url.pathname.endsWith('/episodes'))
      .map(({ url }) => url.pathname.split('/')[4]);
    expect(shows).toEqual([MANKIND.id]);
  });

  it('emits an episode once: a rewatch moved its date, the shelf keeps it', async () => {
    addEpisodes(apple, [
      // Finished long ago, watched again since: one event, the latest
      episodeOf('mankind-5-1', MANKIND, 5, 1, played(T0 + DAY)),
      episodeOf('mankind-5-2', MANKIND, 5, 2, played(T0)),
    ]);
    apple.shelf = ['mankind-5-2', 'mankind-5-1'];
    const session = await openSession();
    const keys = keysOf(await readAll(session));
    expect(keys).toEqual(['mankind-5-2', 'mankind-5-1']);
  });

  it('carries on after the last play it handed out, in a new run', async () => {
    seedOlder();
    const pages: Array<PageRead | ReadFailure> = [];
    let from: PageCursor | null | undefined;
    for (let page = 0; page < 3; page += 1) {
      // A new session each page: a new step of the sync
      const session = await openSession();
      const read = await session.readPage(page, { from, hasTime: () => true });
      pages.push(read);
      from = read.ok && 'next' in read ? read.next : undefined;
    }
    const keys = pages.flatMap((read) => keysOf([pageOf(read)]));
    expect(keys).toEqual([
      'mankind-5-2',
      'mankind-5-1',
      'mankind-4-10',
      'mankind-4-9',
      'mankind-1-1',
    ]);
    expect(from).toBeNull();
  });

  it('hands out a long history in pages', async () => {
    const episodes = Array.from({ length: 230 }, (_, at) =>
      episodeOf(
        `mankind-${at}`,
        MANKIND,
        1 + Math.floor(at / 10),
        (at % 10) + 1,
        played(T0 - (at + 1) * DAY),
      ),
    );
    addEpisodes(apple, [
      episodeOf('mankind-new', MANKIND, 30, 1, played(T0)),
      ...episodes,
    ]);
    apple.shelf = ['mankind-new'];
    const session = await openSession();
    const pages = await readAll(session);
    const keys = keysOf(pages);
    expect(keys).toEqual(['mankind-new', ...episodes.map(({ id }) => id)]);
    expect(Math.max(...pages.map((page) => page.entries.length))).toBe(100);
    // Past 100 episodes, the show is read in parts
    const parts = apple.requests
      .filter(({ url }) => url.pathname.endsWith('/episodes'))
      .map(({ url }) => url.searchParams.get('nextToken'));
    expect(parts).toEqual(['0:100', '100:100', '200:100']);
  });

  it('stops for the next step when out of time before reading the shows', async () => {
    seedOlder();
    const session = await openSession();
    const first = await session.readPage(0, { hasTime: () => true });
    const next = first.ok && 'next' in first ? first.next : undefined;
    const read = await session.readPage(1, {
      from: next,
      hasTime: () => false,
    });
    // The next step builds the list again from the shelf's top
    expect(read).toEqual({ ok: true, stalled: true, walking: next });
  });

  it('fails the page naming a show whose episodes are busy, and reads past it once it stays busy', async () => {
    seedOlder();
    apple.down.add('episodes');
    const session = await openSession();
    const first = await session.readPage(0, { hasTime: () => true });
    const next = first.ok && 'next' in first ? first.next : undefined;
    expect(
      await session.readPage(1, { from: next, hasTime: () => true }),
    ).toEqual({
      busy: [MANKIND.id],
      ok: false,
      reason: 'unavailable',
    });
    const past = pageOf(
      await session.readPage(1, {
        from: next,
        hasTime: () => true,
        readPast: new Set([MANKIND.id]),
      }),
    );
    expect(past.entries).toEqual([]);
  });

  it('names the shows it read, so a run of theirs busy is over', async () => {
    seedOlder();
    const session = await openSession();
    const first = await session.readPage(0, { hasTime: () => true });
    const next = first.ok && 'next' in first ? first.next : undefined;
    const past = pageOf(
      await session.readPage(1, { from: next, hasTime: () => true }),
    );
    expect(past.answered).toEqual([MANKIND.id]);
  });

  it('is changed when a show’s episodes come without their playables', async () => {
    seedOlder();
    apple.bodies.set('episodes', { data: { episodes: [] } });
    const session = await openSession();
    const first = await session.readPage(0, { hasTime: () => true });
    const next = first.ok && 'next' in first ? first.next : undefined;
    expect(
      await session.readPage(1, { from: next, hasTime: () => true }),
    ).toEqual({
      ok: false,
      reason: 'changed',
    });
  });

  it('is the end straight away for an empty history', async () => {
    const session = await openSession();
    expect(keysOf(await readAll(session))).toEqual([]);
  });
});

describe('the shelf against the sync’s cut-off', () => {
  const STOP = T0 - 5 * DAY;
  const BLUEY = { id: 'umc.cmc.bluey', title: 'Bluey' };

  /** iPlayer plays on the shelf, a day apart from `from` on */
  const otherApps = (count: number, from: number) =>
    Array.from({ length: count }, (_, at) =>
      episodeOf(
        `bluey-1-${at + 1}`,
        BLUEY,
        1,
        at + 1,
        played(from - at * DAY, { channelId: IPLAYER_CHANNEL }),
      ),
    );

  const shelfReads = () =>
    apple.requests.filter(({ url }) => url.pathname.includes('/shelves/'))
      .length;

  it('ends the run on a first page of other apps’ plays all before the cut-off, reading no further', async () => {
    const others = otherApps(20, STOP - HOUR);
    addEpisodes(apple, [
      ...others,
      episodeOf('ted-4-1', TED, 4, 1, played(STOP - 30 * DAY)),
    ]);
    apple.shelf = [...others.map(({ id }) => id), 'ted-4-1'];
    const run = await readRun(await openSession(), STOP);
    expect(run).toEqual({ pages: 1, taken: [] });
    expect(shelfReads()).toBe(1);
  });

  it('ends the run on the page where any app’s plays pass the cut-off: the sync takes the same entries', async () => {
    // Today's Apple TV+ play, then other apps' back past the cut-off
    const others = otherApps(19, T0 - HOUR);
    addEpisodes(apple, [
      episodeOf('ted-4-2', TED, 4, 2, played(T0)),
      ...others,
      episodeOf('ted-4-1', TED, 4, 1, played(T0 - 30 * DAY)),
    ]);
    apple.shelf = ['ted-4-2', ...others.map(({ id }) => id), 'ted-4-1'];

    const cut = await readRun(await openSession(), STOP);
    expect(shelfReads()).toBe(1);
    const whole = await readRun(await openSession(), STOP, {
      tellReader: false,
    });
    expect(cut.taken).toEqual(whole.taken);
    expect(cut.taken.map(({ key }) => key)).toEqual(['ted-4-2']);
    expect(cut.pages).toBe(1);
    expect(whole.pages).toBe(2);
  });

  it('reads a first sync’s shelf to its end, as without a cut-off', async () => {
    const others = otherApps(19, T0 - HOUR);
    addEpisodes(apple, [
      episodeOf('ted-4-2', TED, 4, 2, played(T0)),
      ...others,
    ]);
    apple.shelf = ['ted-4-2', ...others.map(({ id }) => id)];
    const session = await openSession();
    const page = pageOf(
      await session.readPage(0, { hasTime: () => true, stopBefore: null }),
    );
    expect(page.entries.map(({ key }) => key)).toEqual(['ted-4-2']);
  });
});
