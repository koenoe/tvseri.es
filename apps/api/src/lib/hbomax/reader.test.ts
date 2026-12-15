import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type {
  HistorySession,
  PageCursor,
  PageRead,
  ReadFailure,
  SweepPlan,
} from '@/lib/connections/reader';
import { getCacheItem } from '@/lib/db/cache';

import {
  BEARER,
  type FakeHbo,
  type FakeVideo,
  fakeHbo,
  fakeJwt,
  hboJar,
  MEMBER,
} from '../../../test/fakeHbo';
import { hbomaxReader } from './reader';

vi.mock('@tvseri.es/utils', async (original) => ({
  ...(await original<typeof import('@tvseri.es/utils')>()),
  sleep: async () => {},
}));
vi.mock('@/lib/connections/pace', () => ({
  createPacer: () => async () => {},
}));

let hbo: FakeHbo;

beforeEach(() => {
  hbo = fakeHbo();
  vi.stubGlobal('fetch', hbo.fetch);
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('hbomaxReader.link', () => {
  it('swaps the session cookie for the bearer and stores the open profile', async () => {
    expect(await hbomaxReader.link(hboJar())).toEqual({
      latest: null,
      ok: true,
      profileId: 'profile-alex',
      profileName: 'Alex',
      secret: BEARER,
      total: null,
    });
  });

  it('reads the profile open in the browser, not the first one', async () => {
    hbo.state.selectedProfileId = 'profile-beth';
    expect(await hbomaxReader.link(hboJar())).toMatchObject({
      profileId: 'profile-beth',
      profileName: 'Beth',
    });
  });

  // A signed-out browser still gets a token: an anonymous one, whose markers
  // answer as no history
  it('refuses a signed-out browser’s session', async () => {
    expect(await hbomaxReader.link(hboJar('expired'))).toEqual({
      ok: false,
      reason: 'signed-out',
    });
  });

  it('refuses a jar without the session cookie', async () => {
    expect(await hbomaxReader.link([])).toEqual({
      ok: false,
      reason: 'signed-out',
    });
  });
});

describe('hbomaxReader.open', () => {
  it('opens the linked profile’s session', async () => {
    expect(await hbomaxReader.open(BEARER, 'profile-alex')).toMatchObject({
      ok: true,
      session: { secret: BEARER },
    });
  });

  it('is signed out on a bearer the service refuses (400 invalid.token)', async () => {
    expect(await hbomaxReader.open('revoked', 'profile-alex')).toEqual({
      ok: false,
      reason: 'signed-out',
    });
  });

  it('stops on another profile rather than read its viewing', async () => {
    hbo.state.selectedProfileId = 'profile-beth';
    expect(await hbomaxReader.open(BEARER, 'profile-alex')).toEqual({
      ok: false,
      reason: 'profile-changed',
    });
  });

  // The bearer follows the hosts the bootstrap names
  it('never sends the bearer to a host off HBO Max', async () => {
    hbo.state.routing = {
      domain: 'api.hbomax.com.example.net',
      env: 'prd',
      homeMarket: 'emea',
      tenant: 'beam',
    };
    expect(await hbomaxReader.open(BEARER, 'profile-alex')).toEqual({
      ok: false,
      reason: 'changed',
    });
    expect(
      hbo.state.calls.every(({ hostname }) => hostname.endsWith('.hbomax.com')),
    ).toBe(true);
  });

  it('is changed when the bootstrap names no market', async () => {
    hbo.state.routing = { domain: 'api.hbomax.com', env: 'prd' };
    expect(await hbomaxReader.open(BEARER, 'profile-alex')).toMatchObject({
      reason: 'changed',
    });
  });

  // HBO Max's word on the bearer is its 400 `invalid.token`, never a 401 or
  // 403: those are an edge or the app refusing every member alike
  it.each([
    [401, '{"errors":[{"code":"unauthorized"}]}'],
    [403, '<html>Forbidden</html>'],
    [403, '{"errors":[{"code":"invalid.token"}]}'],
  ])('is a failed read, not signed out, on a %s', async (status, text) => {
    hbo.state.failNext.push({
      match: (url: URL) => url.pathname === '/users/me',
      status,
      text,
    });
    expect(await hbomaxReader.open(BEARER, 'profile-alex')).toEqual({
      ok: false,
      reason: 'read-failed',
    });
  });

  it('is unavailable when the service errors twice', async () => {
    const users = (url: URL) => url.pathname === '/users/me';
    hbo.state.failNext.push(
      { match: users, status: 503, text: '' },
      { match: users, status: 503, text: '' },
    );
    expect(await hbomaxReader.open(BEARER, 'profile-alex')).toMatchObject({
      ok: false,
      reason: 'unavailable',
    });
  });
});

const T0 = Date.parse('2026-11-29T21:48:24.059Z');
const MIN = 60_000;
const IMPORT = '2022-09-02T22:55:43.734Z';
const LISTED = Date.parse('2025-10-25T23:00:00Z');

const episode = (
  id: string,
  showId: string,
  season: number,
  number: number,
  name = `Episode ${number}`,
): FakeVideo => ({
  episodeNumber: number,
  firstAvailable: LISTED,
  id,
  name,
  seasonNumber: season,
  showId,
  videoType: 'EPISODE',
});

/** A catalogue of `count` unplayed episodes, plus whatever a test adds */
const catalogue = (count: number) => {
  hbo.state.shows.set('show-filler', 'Filler');
  for (let n = 0; n < count; n++) {
    hbo.state.videos.push(
      episode(`filler-${String(n).padStart(5, '0')}`, 'show-filler', 1, n),
    );
  }
};

const played = (
  video: FakeVideo,
  position: number,
  runtime: number,
  created: number | string,
) => {
  hbo.state.videos.push(video);
  hbo.state.markers.set(video.id, {
    created:
      typeof created === 'string' ? created : new Date(created).toISOString(),
    position,
    runtime,
  });
};

const opened = async (plan?: SweepPlan): Promise<HistorySession> => {
  const open = await hbomaxReader.open(BEARER, 'profile-alex', plan);
  if (!open.ok) {
    throw new Error(`not opened: ${open.reason}`);
  }
  return open.session;
};

type Read = Exclude<PageRead, Readonly<{ walking: unknown }>> | ReadFailure;

/** Reads a page as the sync does: a fresh session per step until it's ready */
const readPage = async (
  page: number,
  from?: PageCursor | null,
  plan?: SweepPlan,
  readPast?: ReadonlySet<string>,
): Promise<Read> => {
  for (let step = 0; step < 50; step++) {
    const read = await (await opened(plan)).readPage(page, {
      from,
      hasTime: () => true,
      readPast,
    });
    if (!read.ok || !('walking' in read)) {
      return read;
    }
  }
  throw new Error('never ready');
};

const entriesOf = async (page = 0, from?: PageCursor | null) => {
  const read = await readPage(page, from);
  if (!read.ok) {
    throw new Error(`read failed: ${read.reason}`);
  }
  return read.page;
};

const nextOf = (read: Read) => (read.ok ? read.next : undefined);

describe('a bearer HBO Max renews on a read', () => {
  const RENEWED = fakeJwt({ anonymous: false, jti: 'fake-2', sub: MEMBER });
  const stLine = (value: string) =>
    `st=${value}; Path=/; Domain=.api.hbomax.com; Secure; HttpOnly`;
  const renewedLine = stLine(RENEWED);
  const BOOTSTRAP = '/session-context/headwaiter/v1/bootstrap';

  beforeEach(() => {
    catalogue(40);
  });

  it('becomes the secret and signs the next call', async () => {
    const session = await opened();
    hbo.state.renewals.set('/content/videos', {
      bearer: RENEWED,
      line: renewedLine,
    });
    // The listing's later pages only answer the renewed bearer
    expect(await session.readPage(0, { hasTime: () => true })).toEqual({
      ok: true,
      walking: { page: 0, token: 'top' },
    });
    expect(session.secret).toBe(RENEWED);
  });

  it('comes back with an open that fails after it, so the sync keeps it', async () => {
    hbo.state.renewals.set(BOOTSTRAP, { bearer: RENEWED, line: renewedLine });
    hbo.state.selectedProfileId = 'profile-beth';
    expect(await hbomaxReader.open(BEARER, 'profile-alex')).toEqual({
      ok: false,
      reason: 'profile-changed',
      secret: RENEWED,
    });
  });

  it('is taken from the bootstrap, before the session is routed', async () => {
    hbo.state.renewals.set(BOOTSTRAP, { bearer: RENEWED, line: renewedLine });
    expect(await hbomaxReader.open(BEARER, 'profile-alex')).toMatchObject({
      ok: true,
      session: { secret: RENEWED },
    });
  });

  it('is stored by the link that saw it', async () => {
    hbo.state.renewals.set('/users/me', { bearer: RENEWED, line: renewedLine });
    expect(await hbomaxReader.link(hboJar())).toMatchObject({
      ok: true,
      profileName: 'Alex',
      secret: RENEWED,
    });
  });

  // A deleted session is HBO Max signing out: `invalid.token` says so
  it.each([
    ['Max-Age=0', 'st=; Max-Age=0; Path=/'],
    [
      'an Expires in the past',
      `st=${RENEWED}; Expires=Thu, 01 Jan 1970 00:00:00 GMT`,
    ],
    ['an empty value', 'st=; Path=/'],
  ])('is not taken from a deletion: %s', async (_, line) => {
    const session = await opened();
    hbo.state.renewals.set('/content/videos', { line });
    expect(await session.readPage(0, { hasTime: () => true })).toEqual({
      ok: true,
      walking: { page: 0, token: 'top' },
    });
    expect(session.secret).toBe(BEARER);
  });

  it('leaves the secret as it was when no answer sets one', async () => {
    const session = await opened();
    await session.readPage(0, { hasTime: () => true });
    expect(session.secret).toBe(BEARER);
  });

  // An `st` from an edge or a cookieless mint would turn every later read
  // into no history or signed out: only the same member's is taken
  it.each([
    [
      'an anonymous token',
      fakeJwt({ anonymous: true, jti: 'fake-3', sub: MEMBER }),
    ],
    [
      'another member’s token',
      fakeJwt({ anonymous: false, jti: 'fake-4', sub: 'USERID:bolt:other' }),
    ],
    ['a token that is no JWT', 'not-a-jwt'],
    [
      'a JWT whose payload is no JSON',
      `${BEARER.split('.')[0]}.bm90IGpzb24.fake-signature`,
    ],
  ])('is not taken from %s', async (_, value) => {
    const session = await opened();
    hbo.state.renewals.set('/content/videos', { line: stLine(value) });
    expect(await session.readPage(0, { hasTime: () => true })).toEqual({
      ok: true,
      walking: { page: 0, token: 'top' },
    });
    expect(session.secret).toBe(BEARER);
  });

  it('is not taken from the bootstrap when anonymous', async () => {
    hbo.state.renewals.set(BOOTSTRAP, {
      line: stLine(fakeJwt({ anonymous: true, sub: MEMBER })),
    });
    expect(await hbomaxReader.open(BEARER, 'profile-alex')).toMatchObject({
      ok: true,
      session: { secret: BEARER },
    });
  });
});

describe('hbomaxReader.readPage', () => {
  beforeEach(() => {
    hbo.state.shows.set('show-succession', 'Succession');
    hbo.state.shows.set('show-hg', 'Heaven’s Gate: The Cult of Cults');
  });

  // A kids profile lists fewer titles: stored for the market, they would
  // shrink every member's history
  it('never stores the market’s catalogue from a kids profile', async () => {
    catalogue(40);
    hbo.state.selectedProfileId = 'profile-kids';
    const readKids = async () => {
      for (let step = 0; step < 50; step++) {
        const open = await hbomaxReader.open(BEARER, 'profile-kids');
        if (!open.ok) {
          throw new Error(`not opened: ${open.reason}`);
        }
        const read = await open.session.readPage(0, { hasTime: () => true });
        if (!read.ok || !('walking' in read)) {
          return read;
        }
      }
      throw new Error('never ready');
    };
    expect(await readKids()).toMatchObject({ ok: true });
    expect(await getCacheItem('hbomax:titles:emea-gb')).toBeUndefined();
    const listings = () =>
      hbo.state.calls.filter(({ pathname }) => pathname === '/content/videos')
        .length;
    hbo.state.selectedProfileId = 'profile-alex';
    const before = listings();
    await entriesOf();
    expect(listings()).toBeGreaterThan(before);
    // The market's list, once there, serves the kids profile too
    hbo.state.selectedProfileId = 'profile-kids';
    const listed = listings();
    await readKids();
    expect(listings()).toBe(listed);
  });

  it('lists the market first, then reads in a fresh step', async () => {
    catalogue(40);
    played(episode('hg-3', 'show-hg', 1, 3), 3039, 3060, T0);
    const session = await opened();
    expect(await session.readPage(0, { hasTime: () => true })).toEqual({
      ok: true,
      walking: { page: 0, token: 'top' },
    });
    const first = await readPage(0);
    expect(first.ok && first.page).toEqual({
      entries: [
        {
          key: 'urn:hbo:episode:hg-3',
          row: {
            episode: 3,
            index: 0,
            season: 1,
            title: 'Heaven’s Gate: The Cult of Cults',
            watchedAt: T0,
            watchProvider: 'HBO Max',
          },
          watchedAt: T0,
        },
      ],
      invalid: 0,
      more: false,
      shows: [{ at: T0, id: 'show-hg' }],
    });
    expect(await entriesOf(1, nextOf(first))).toEqual({
      entries: [],
      invalid: 0,
    });
  });

  it('merges every batch newest first', async () => {
    catalogue(450);
    // Spread across batches, the newest in the last one
    played(episode('a-1', 'show-succession', 1, 1), 3200, 3300, T0 - 3 * MIN);
    played(episode('zz-3', 'show-succession', 1, 3), 3200, 3300, T0);
    played(episode('m-2', 'show-succession', 1, 2), 3200, 3300, T0 - MIN);
    const { entries } = await entriesOf();
    expect(entries.map(({ key }) => key)).toEqual([
      'urn:hbo:episode:zz-3',
      'urn:hbo:episode:m-2',
      'urn:hbo:episode:a-1',
    ]);
  });

  it('asks the markers about at most 100 ids at a time', async () => {
    catalogue(420);
    await entriesOf();
    const markerCalls = hbo.state.calls.filter(({ pathname }) =>
      pathname.startsWith('/markers/'),
    );
    expect(markerCalls.length).toBeGreaterThanOrEqual(5);
    for (const url of markerCalls) {
      const ids = decodeURIComponent(url.pathname.split('/').at(-1) ?? '');
      expect(ids.split(',').length).toBeLessThanOrEqual(100);
    }
  });

  it('drops previews, keeps unfinished plays for review and films without a row', async () => {
    catalogue(10);
    // An autoplayed preview: 2 seconds
    played(episode('preview', 'show-succession', 2, 7), 2, 3380, T0);
    // Stopped halfway
    played(episode('half', 'show-succession', 1, 4), 1600, 3390, T0 - MIN);
    // In the credits: 170 s before the end, at 94 %
    played(
      episode('credits', 'show-succession', 1, 5),
      2774,
      2944,
      T0 - 2 * MIN,
    );
    // A film, finished
    played(
      {
        episodeNumber: null,
        firstAvailable: LISTED,
        id: 'film',
        name: 'King Richard',
        seasonNumber: null,
        showId: null,
        videoType: 'MOVIE',
      },
      8400,
      8680,
      T0 - 3 * MIN,
    );
    const { entries } = await entriesOf();
    expect(entries).toEqual([
      expect.objectContaining({
        key: 'urn:hbo:episode:half',
        unfinished: true,
        watchedAt: T0 - MIN,
      }),
      expect.objectContaining({
        key: 'urn:hbo:episode:credits',
        row: expect.objectContaining({ episode: 5 }),
        watchedAt: T0 - 2 * MIN,
      }),
      { key: 'urn:hbo:feature:film', row: null, watchedAt: T0 - 3 * MIN },
    ]);
    expect(entries[1]).not.toHaveProperty('unfinished');
  });

  it('writes an import’s finished plays without a date, and none of its unfinished ones', async () => {
    catalogue(10);
    for (let n = 1; n <= 4; n++) {
      played(episode(`imp-${n}`, 'show-succession', 3, n), 3700, 3772, IMPORT);
    }
    played(episode('imp-5', 'show-succession', 3, 5), 349, 3403, IMPORT);
    const { entries } = await entriesOf();
    expect(entries).toHaveLength(4);
    for (const entry of entries) {
      expect(entry.unfinished).toBeUndefined();
      expect(entry.row?.watchedAt).toBeNull();
      // Ordered by the import's date all the same
      expect(entry.watchedAt).toBe(Date.parse(IMPORT));
    }
  });

  it('names the shows by their own lookup when the videos don’t bring them', async () => {
    hbo.state.includeShows = false;
    catalogue(10);
    played(episode('hg-1', 'show-hg', 1, 1), 2895, 2916, T0);
    const { entries } = await entriesOf();
    expect(entries[0]?.row?.title).toBe('Heaven’s Gate: The Cult of Cults');
  });

  // Since 3 Dec 2026 the listing's episodes link only their season; by-id
  // answers may follow: the show the catalogue placed it in names it
  it('names an episode whose answer links only its season by the show the catalogue placed it in', async () => {
    hbo.state.idRowsLinkShow = false;
    catalogue(10);
    played(episode('hg-1', 'show-hg', 1, 1), 2895, 2916, T0);
    const { entries, shows } = await entriesOf();
    expect(entries[0]?.row?.title).toBe('Heaven’s Gate: The Cult of Cults');
    expect(shows).toEqual([{ at: T0, id: 'show-hg' }]);
  });

  // The listing's way before 3 Dec 2026, should it come back
  it('skips the shows listing when the listing links each episode’s show and no watchlist titles are asked', async () => {
    hbo.state.listingLinks = 'show';
    catalogue(10);
    played(episode('hg-1', 'show-hg', 1, 1), 2895, 2916, T0);
    const { entries } = await entriesOf();
    expect(entries.map(({ key }) => key)).toEqual(['urn:hbo:episode:hg-1']);
    expect(
      hbo.state.calls.some(
        ({ pathname, searchParams }) =>
          pathname === '/content/shows' && searchParams.has('filter[showType]'),
      ),
    ).toBe(false);
  });

  describe('a night over seasons', () => {
    /** An old film: only a night that asks about every title finds it */
    const oldFilm: FakeVideo = {
      episodeNumber: null,
      firstAvailable: LISTED,
      id: 'old-film',
      name: 'Old Film',
      seasonNumber: null,
      showId: null,
      videoType: 'MOVIE',
    };
    const showListings = () =>
      hbo.state.calls.filter(
        ({ pathname, searchParams }) =>
          pathname === '/content/shows' && searchParams.has('filter[showType]'),
      );
    /** The market listed, then a night of candidates: what it found */
    const night = async (withEpisode = true) => {
      if (withEpisode) {
        played(episode('hg-1', 'show-hg', 1, 1), 2895, 2916, T0);
      }
      played(oldFilm, 6000, 6100, T0);
      await entriesOf();
      const read = await readPage(0, undefined, {
        full: false,
        newSince: T0,
        shows: ['show-hg'],
        titles: [],
      });
      if (!read.ok) {
        throw new Error(`read failed: ${read.reason}`);
      }
      return read.page.entries.map(({ key }) => key);
    };
    const EVERY_TITLE = ['urn:hbo:episode:hg-1', 'urn:hbo:feature:old-film'];
    let error: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
      error = vi.spyOn(console, 'error').mockImplementation(() => {});
      // The production shape since 3 Dec 2026: by-id rows link only their season
      hbo.state.idRowsLinkShow = false;
      catalogue(10);
    });

    it('asks only about the candidates once the market’s shows place the seasons', async () => {
      expect(await night()).toEqual(['urn:hbo:episode:hg-1']);
      expect(showListings()).not.toHaveLength(0);
      expect(error).not.toHaveBeenCalled();
    });

    it('places miniseries seasons too', async () => {
      hbo.state.miniseries.add('show-hg');
      expect(await night()).toEqual(['urn:hbo:episode:hg-1']);
      expect(error).not.toHaveBeenCalled();
    });

    // The safety net: a shows answer without season links places no episode,
    // so the night asks about every title, loudly, rather than miss a play
    it('asks about every title when /content/shows carries no season links', async () => {
      hbo.state.showsLinkSeasons = false;
      // 30 shows more: two pages' worth
      for (let n = 0; n < 30; n++) {
        hbo.state.videos.push(episode(`s-${n}`, `show-${n}`, 1, 1));
      }
      expect(await night(false)).toEqual(['urn:hbo:feature:old-film']);
      expect(error).toHaveBeenCalledWith(
        expect.stringContaining('shows unreadable (changed)'),
      );
      expect(error).toHaveBeenCalledWith(
        expect.stringContaining('the catalogue names no show'),
      );
      // Fails fast on page 1 per run, not every page
      expect(showListings()).toHaveLength(2);
    });

    it.each([
      ['refused', 400, '{"errors":[{"code":"invalid.parameter"}]}'],
      ['down', 503, ''],
    ])(
      'asks about every title when the shows listing is %s',
      async (_, status, text) => {
        for (let n = 0; n < 4; n++) {
          hbo.state.failNext.push({
            match: ({ pathname, searchParams }) =>
              pathname === '/content/shows' &&
              searchParams.has('filter[showType]'),
            status,
            text,
          });
        }
        expect(await night(false)).toEqual(['urn:hbo:feature:old-film']);
        expect(error).toHaveBeenCalledWith(
          expect.stringContaining('shows unreadable'),
        );
      },
    );

    // Only the season link's key is known: another shape reads as no link
    it('lists a season link of another shape as no link, and asks about every title', async () => {
      const page = {
        data: [{ id: 'hg-1', relationships: { season: { data: [] } } }],
        meta: { totalPages: 1 },
      };
      hbo.state.failNext.push({
        match: (url) =>
          url.searchParams.get('filter[videoType]') === 'EPISODE' &&
          url.searchParams.get('page[number]') === '1',
        status: 200,
        text: JSON.stringify(page),
      });
      expect(await night()).toEqual(EVERY_TITLE);
      expect(error).toHaveBeenCalledWith(
        expect.stringContaining('links no show or season'),
      );
    });
  });

  // Skipped quietly, every episode would read as no history
  it('is changed when no played episode can be named', async () => {
    hbo.state.includeShows = false;
    catalogue(10);
    played(episode('hg-1', 'show-unknown', 1, 1), 2895, 2916, T0);
    expect(await readPage(0)).toEqual({ ok: false, reason: 'changed' });
  });

  // The watch route places an episode neither its answer nor the catalogue
  // does. Down, it is the service busy, not a reader that changed: the sync
  // tries again later instead of raising the changed alarm
  it('is unavailable, not changed, when the watch route placing an episode is down', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    hbo.state.idRowsLinkShow = false;
    hbo.state.showsLinkSeasons = false;
    catalogue(10);
    played(episode('hg-1', 'show-hg', 1, 1), 2895, 2916, T0);
    const watch = ({ pathname }: URL) =>
      pathname.startsWith('/cms/routes/video/watch/');
    hbo.state.failNext.push(
      { match: watch, status: 503, text: '' },
      { match: watch, status: 503, text: '' },
    );
    expect(await readPage(0)).toMatchObject({
      busy: ['season-show-hg-1'],
      ok: false,
      reason: 'unavailable',
    });
    expect(error).not.toHaveBeenCalledWith(
      expect.stringContaining('places no episode in a show'),
    );
    // Busy run after run, the sync reads past it: the page goes on without
    // those plays, never as a changed reader
    hbo.state.failNext.push(
      { match: watch, status: 503, text: '' },
      { match: watch, status: 503, text: '' },
    );
    const past = await readPage(
      0,
      undefined,
      undefined,
      new Set(['season-show-hg-1']),
    );
    expect(past.ok && past.page.entries).toEqual([]);
  });

  it('names the episode by its watch route once that answers', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    hbo.state.idRowsLinkShow = false;
    hbo.state.showsLinkSeasons = false;
    catalogue(10);
    played(episode('hg-1', 'show-hg', 1, 1), 2895, 2916, T0);
    const { answered, entries } = await entriesOf();
    expect(entries[0]?.row?.title).toBe('Heaven’s Gate: The Cult of Cults');
    // A season busy on an earlier run is no longer
    expect(answered).toEqual(['season-show-hg-1']);
  });

  it('pages a long history, saying there’s more', async () => {
    catalogue(10);
    for (let n = 0; n < 60; n++) {
      played(
        episode(`ep-${n}`, 'show-succession', 1, n + 1),
        3300,
        3360,
        T0 - n * MIN,
      );
    }
    const first = await readPage(0);
    expect(first.ok && first.page.entries).toHaveLength(50);
    expect(first.ok && first.page.more).toBe(true);
    const second = await entriesOf(1, nextOf(first));
    expect(second.entries.map(({ key }) => key)).toEqual(
      Array.from({ length: 10 }, (_, at) => `urn:hbo:episode:ep-${50 + at}`),
    );
    expect(second.more).toBe(false);
  });

  // The markers are asked again from the first in the next step: the sync
  // counts such steps, so a service too slow for one can't loop
  it('says a step out of time on the markers kept nothing, and where the run was', async () => {
    catalogue(10);
    for (let n = 0; n < 60; n++) {
      played(
        episode(`ep-${n}`, 'show-succession', 1, n + 1),
        3300,
        3360,
        T0 - n * MIN,
      );
    }
    const next = nextOf(await readPage(0));
    const session = await opened();
    expect(
      await session.readPage(1, { from: next, hasTime: () => false }),
    ).toEqual({ ok: true, stalled: true, walking: next });
  });

  // Each step sweeps the markers anew: a page by position would shift
  it('reads on after the last play handed out, though one went between steps', async () => {
    catalogue(10);
    for (let n = 0; n < 60; n++) {
      played(
        episode(`ep-${n}`, 'show-succession', 1, n + 1),
        3300,
        3360,
        T0 - n * MIN,
      );
    }
    const first = await readPage(0);
    hbo.state.markers.delete('ep-3');
    const second = await entriesOf(1, nextOf(first));
    expect(second.entries.map(({ key }) => key)).toEqual(
      Array.from({ length: 10 }, (_, at) => `urn:hbo:episode:ep-${50 + at}`),
    );
  });

  it('reads the market the bootstrap names', async () => {
    hbo.state.homeMarket = 'amer';
    catalogue(10);
    played(episode('hg-1', 'show-hg', 1, 1), 2895, 2916, T0);
    expect((await entriesOf()).entries).toHaveLength(1);
    expect(
      hbo.state.calls
        .filter(({ pathname }) => pathname.startsWith('/markers/'))
        .every(
          ({ hostname }) => hostname === 'busy.any-amer.prd.api.hbomax.com',
        ),
    ).toBe(true);
  });

  it('renews a session state the markers no longer take, once', async () => {
    catalogue(250);
    played(episode('hg-1', 'show-hg', 1, 1), 2895, 2916, T0);
    // Stops being taken after the first markers call
    let markers = 0;
    const real = hbo.fetch;
    vi.stubGlobal('fetch', async (input: string, init?: RequestInit) => {
      if (String(input).includes('/markers/') && ++markers === 2) {
        hbo.state.states.clear();
      }
      return real(input, init);
    });
    expect((await entriesOf()).entries).toHaveLength(1);
  });

  it('fails the read when a fresh state is refused too', async () => {
    catalogue(10);
    await readPage(1);
    hbo.state.failNext.push(
      ...[0, 1].map(() => ({
        match: (url: URL) => url.pathname.startsWith('/markers/'),
        status: 400,
        text: '{"errors":[{"detail":"request is missing required request context"}]}',
      })),
    );
    expect(await readPage(0)).toEqual({ ok: false, reason: 'read-failed' });
  });

  it('is signed out when the bearer is revoked mid-read', async () => {
    catalogue(10);
    await readPage(1);
    hbo.state.failNext.push({
      match: (url) => url.pathname.startsWith('/markers/'),
      status: 400,
      text: '{"errors":[{"code":"invalid.token"}]}',
    });
    expect(await readPage(0)).toEqual({ ok: false, reason: 'signed-out' });
  });

  it('is changed when every marker is out of shape', async () => {
    catalogue(10);
    played(episode('hg-1', 'show-hg', 1, 1), 2895, 2916, T0);
    await readPage(1);
    hbo.state.failNext.push({
      match: (url) => url.pathname.startsWith('/markers/'),
      status: 200,
      text: '[{"id":"hg-1","when":"yesterday"}]',
    });
    expect(await entriesOf()).toEqual({ entries: [], invalid: 1, more: false });
  });
});

describe('a nightly HBO Max run', () => {
  const HOUR = 3_600_000;
  const DAY = 24 * HOUR;
  const LISTED_AT = Date.parse('2026-11-20T04:00:00Z');
  const LAST_SYNC = LISTED_AT + 6 * DAY;
  const NIGHT = LAST_SYNC + DAY;
  const NIGHTLY: SweepPlan = {
    full: false,
    newSince: LAST_SYNC - 2 * DAY,
    shows: ['show-remembered'],
    titles: [],
  };

  /** Ids the markers were asked about since `from` (a count of calls) */
  const askedSince = (from: number) => {
    const calls = hbo.state.calls
      .slice(from)
      .filter(({ pathname }) => pathname.startsWith('/markers/'));
    return {
      calls: calls.length,
      ids: calls.flatMap((url) =>
        decodeURIComponent(url.pathname.split('/').at(-1) ?? '').split(','),
      ),
    };
  };

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(LISTED_AT);
    // The production shape since 3 Dec 2026: by-id rows link only their season
    hbo.state.idRowsLinkShow = false;
    for (const [id, name] of [
      ['show-remembered', 'Remembered'],
      ['show-watching', 'Watching'],
      ['show-other', 'Other'],
    ] as const) {
      hbo.state.shows.set(id, name);
    }
    catalogue(400);
    for (let n = 1; n <= 3; n++) {
      hbo.state.videos.push(
        episode(`rem-${n}`, 'show-remembered', 1, n),
        episode(`watch-${n}`, 'show-watching', 1, n),
        episode(`other-${n}`, 'show-other', 1, n),
      );
    }
    // The market listed before tonight: every title then is old
    await entriesOf();
    vi.setSystemTime(NIGHT);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('asks only about its shows, Continue Watching’s and new titles, and finds every play there', async () => {
    const played_ = (id: string, at: number) =>
      hbo.state.markers.set(id, {
        created: new Date(at).toISOString(),
        position: 3300,
        runtime: 3360,
      });
    played_('rem-2', NIGHT - 5 * HOUR);
    // Started tonight: E1 and E2 played, E3 up next on Continue Watching
    played_('watch-1', NIGHT - 4 * HOUR);
    played_('watch-2', NIGHT - 3 * HOUR);
    hbo.state.continueWatching.push('watch-3');
    // Came out since the last sync and watched at once
    hbo.state.videos.push({
      episodeNumber: null,
      firstAvailable: NIGHT - 10 * HOUR,
      id: 'new-film',
      name: 'New Film',
      seasonNumber: null,
      showId: null,
      videoType: 'MOVIE',
    });
    played_('new-film', NIGHT - 2 * HOUR);
    const from = hbo.state.calls.length;

    const { entries } = await (async () => {
      const read = await readPage(0, undefined, NIGHTLY);
      if (!read.ok) {
        throw new Error(read.reason);
      }
      return read.page;
    })();

    expect(entries.map(({ key }) => key)).toEqual([
      'urn:hbo:feature:new-film',
      'urn:hbo:episode:watch-2',
      'urn:hbo:episode:watch-1',
      'urn:hbo:episode:rem-2',
    ]);
    const asked = askedSince(from);
    expect(asked.calls).toBe(1);
    expect([...asked.ids].sort()).toEqual(
      [
        'new-film',
        'rem-1',
        'rem-2',
        'rem-3',
        'watch-1',
        'watch-2',
        'watch-3',
      ].sort(),
    );
  });

  // The research saw the rail's video ids, not how it links their shows:
  // the catalogue's own grouping places them
  it('asks a rail item’s show whole though the rail doesn’t link it', async () => {
    hbo.state.continueWatchingShows = false;
    hbo.state.markers.set('watch-1', {
      created: new Date(NIGHT - 4 * HOUR).toISOString(),
      position: 3300,
      runtime: 3360,
    });
    hbo.state.continueWatching.push('watch-2');
    const read = await readPage(0, undefined, NIGHTLY);
    expect(read.ok && read.page.entries.map(({ key }) => key)).toEqual([
      'urn:hbo:episode:watch-1',
    ]);
  });

  it('warns when the rail names a title it can place in no show', async () => {
    hbo.state.continueWatchingShows = false;
    hbo.state.videos.push({
      episodeNumber: 1,
      firstAvailable: LISTED,
      id: 'unlisted',
      name: 'Unlisted',
      seasonNumber: 1,
      showId: 'show-unlisted',
      videoType: 'CLIP',
    });
    hbo.state.continueWatching.push('unlisted');
    await readPage(0, undefined, NIGHTLY);
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringContaining('1 Continue Watching titles in no show'),
    );
  });

  it('says which shows it found plays of, for the nights after', async () => {
    hbo.state.markers.set('watch-1', {
      created: new Date(NIGHT - 4 * HOUR).toISOString(),
      position: 3300,
      runtime: 3360,
    });
    hbo.state.continueWatching.push('watch-2');
    const read = await readPage(0, undefined, NIGHTLY);
    expect(read.ok && read.page.shows).toEqual([
      { at: NIGHT - 4 * HOUR, id: 'show-watching' },
    ]);
  });

  // Our own data, matched by name: HBO Max carries no TMDB or IMDb id
  it('asks about a show on the member’s watchlist or In progress whole, by its name', async () => {
    for (let n = 1; n <= 3; n++) {
      hbo.state.markers.set(`other-${n}`, {
        created: new Date(NIGHT - (4 - n) * HOUR).toISOString(),
        position: 3300,
        runtime: 3360,
      });
    }
    const read = await readPage(0, undefined, {
      ...NIGHTLY,
      titles: ['OTHER', 'Not on HBO Max'],
    });
    expect(read.ok && read.page.entries.map(({ key }) => key)).toEqual([
      'urn:hbo:episode:other-3',
      'urn:hbo:episode:other-2',
      'urn:hbo:episode:other-1',
    ]);
  });

  it('lists and names the market’s shows once per day, for every member', async () => {
    const shows = () =>
      hbo.state.calls.filter(
        ({ pathname, searchParams }) =>
          pathname === '/content/shows' && searchParams.has('filter[showType]'),
      ).length;
    const plan = { ...NIGHTLY, titles: ['Other'] };
    await readPage(0, undefined, plan);
    const listed = shows();
    expect(listed).toBeGreaterThan(0);
    await readPage(0, undefined, plan);
    expect(shows()).toBe(listed);
  });

  // The documented lag: started and finished between two nights, on no
  // rail by the next, so only the weekly full sweep reads it
  it('leaves a show neither its own nor on Continue Watching to the full sweep', async () => {
    hbo.state.markers.set('other-3', {
      created: new Date(NIGHT - HOUR).toISOString(),
      position: 3300,
      runtime: 3360,
    });
    const nightly = await readPage(0, undefined, NIGHTLY);
    expect(nightly.ok && nightly.page.entries).toEqual([]);
    const full = await readPage(0, undefined, { ...NIGHTLY, full: true });
    expect(full.ok && full.page.entries.map(({ key }) => key)).toEqual([
      'urn:hbo:episode:other-3',
    ]);
  });

  // A changed rail must never read as "nothing new": everything is asked
  it('asks about every title when Continue Watching can’t be read', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    hbo.state.failNext.push({
      match: (url) => url.pathname.startsWith('/cms/collections/'),
      status: 404,
      text: '{"errors":[{"code":"not.found"}]}',
    });
    hbo.state.markers.set('other-3', {
      created: new Date(NIGHT - HOUR).toISOString(),
      position: 3300,
      runtime: 3360,
    });
    const read = await readPage(0, undefined, NIGHTLY);
    expect(read.ok && read.page.entries.map(({ key }) => key)).toEqual([
      'urn:hbo:episode:other-3',
    ]);
  });

  it('is signed out when Continue Watching refuses the bearer', async () => {
    hbo.state.failNext.push({
      match: (url) => url.pathname.startsWith('/cms/collections/'),
      status: 400,
      text: '{"errors":[{"code":"invalid.token"}]}',
    });
    expect(await readPage(0, undefined, NIGHTLY)).toEqual({
      ok: false,
      reason: 'signed-out',
    });
  });

  it('never asks Continue Watching on a full sweep', async () => {
    const from = hbo.state.calls.length;
    await readPage(0, undefined, { ...NIGHTLY, full: true });
    expect(
      hbo.state.calls
        .slice(from)
        .some(({ pathname }) => pathname.startsWith('/cms/')),
    ).toBe(false);
  });
});
