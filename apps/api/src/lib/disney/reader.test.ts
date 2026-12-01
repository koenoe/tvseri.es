import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type {
  HistoryEntry,
  PageCursor,
  PageRead,
} from '@/lib/connections/reader';
import { getCacheItem } from '@/lib/db/cache';

import {
  ACCESS_TOKEN,
  type FakeDisney,
  fakeDisney,
  filmTile,
  pidOf,
} from '../../../test/fakeDisney';
import { disneyReader } from './reader';
import { type DisneyAccess, toSecret } from './secret';

vi.mock('@tvseri.es/utils', async (original) => ({
  ...(await original<typeof import('@tvseri.es/utils')>()),
  sleep: async () => {},
}));
vi.mock('@/lib/connections/pace', () => ({
  createPacer: () => async () => {},
}));

let disney: FakeDisney;

const HOUR = 3_600_000;

const base64url = (text: string) => Buffer.from(text).toString('base64url');

/** An access token as Disney+ mints them: a JWT, its `exp` in seconds */
const jwt = (expiresAt: number) =>
  `${base64url('{"alg":"ES512"}')}.${base64url(JSON.stringify({ exp: Math.floor(expiresAt / 1000) }))}.sig`;

/** What the extension sends: a token its tab minted a moment ago */
const storage = (
  over: Partial<{
    accessToken: string;
    country: string | null;
    kids: boolean;
    profileId: string;
  }> = {},
) => ({
  accessToken: ACCESS_TOKEN,
  country: 'GB',
  kids: false,
  profileId: 'profile-koen',
  ...over,
});

/** A JWT Disney+ takes, good until `expiresAt` */
const tokenUntil = (expiresAt: number) => {
  const token = jwt(expiresAt);
  disney.state.sessions.set(token, 'profile-koen');
  return token;
};

/** The stored secret: the token, good for a few more hours */
const secretOf = (over: Partial<DisneyAccess> = {}) =>
  toSecret({
    accessToken: ACCESS_TOKEN,
    country: 'GB',
    expiresAt: Date.now() + 3 * HOUR,
    kids: false,
    ...over,
  });

beforeEach(() => {
  disney = fakeDisney();
  vi.stubGlobal('fetch', disney.fetch);
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('disneyReader.link', () => {
  // Its own deadline, read off the token: never the browser's clock
  it('names the open profile and keeps the browser’s token with the expiry it carries', async () => {
    const expiresAt = Math.floor((Date.now() + 3 * HOUR) / 1000) * 1000;
    const accessToken = tokenUntil(expiresAt);
    expect(await disneyReader.link([], storage({ accessToken }))).toEqual({
      expiresAt,
      latest: null,
      ok: true,
      profileId: 'profile-koen',
      profileName: 'Koen',
      secret: toSecret({ accessToken, country: 'GB', expiresAt, kids: false }),
      total: null,
    });
    // The server never refreshes: Disney's token service refuses AWS
    expect(disney.callsTo('/graph/v1/device/graphql')).toHaveLength(0);
  });

  it('keeps no expiry further off than a token lives', async () => {
    const accessToken = tokenUntil(Date.now() + 48 * HOUR);
    const linked = await disneyReader.link([], storage({ accessToken }));
    expect(linked.ok && linked.expiresAt).toBeLessThanOrEqual(
      Date.now() + 4 * HOUR,
    );
  });

  // As long as Disney+ makes one live (`expiresIn`, 14,400 seconds)
  it('gives a token that carries no expiry four hours', async () => {
    const before = Date.now();
    const linked = await disneyReader.link([], storage());
    expect(linked.ok && linked.expiresAt).toBeGreaterThanOrEqual(
      before + 4 * HOUR,
    );
  });

  it('is signed out without a session from the site’s storage', async () => {
    expect(await disneyReader.link([])).toEqual({
      ok: false,
      reason: 'signed-out',
    });
  });

  it('refuses a token that has run out, or nearly, as signed out, asking Disney+ nothing', async () => {
    for (const expiresAt of [Date.now() - 1000, Date.now() + 60_000]) {
      expect(
        await disneyReader.link([], storage({ accessToken: jwt(expiresAt) })),
      ).toEqual({ ok: false, reason: 'signed-out' });
    }
    expect(disney.state.calls).toHaveLength(0);
  });

  it('refuses a token Disney+ won’t take as signed out', async () => {
    expect(
      await disneyReader.link([], storage({ accessToken: 'revoked' })),
    ).toEqual({ ok: false, reason: 'signed-out' });
  });

  // The storage changed between the extension's two reads (a profile switch)
  it('refuses a token that reads another profile than the browser said', async () => {
    disney.state.sessions.set(ACCESS_TOKEN, 'profile-kids');
    expect(await disneyReader.link([], storage())).toEqual({
      ok: false,
      reason: 'read-failed',
    });
  });

  it('is unavailable when Disney+ is down', async () => {
    for (let n = 0; n < 2; n++) {
      disney.state.failNext.push({
        match: (url) => url.pathname.includes('graphql'),
        status: 503,
        text: '',
      });
    }
    expect(await disneyReader.link([], storage())).toMatchObject({
      ok: false,
      reason: 'unavailable',
    });
  });

  // A WAF or a block on AWS's addresses says nothing about the session
  it('reads a 403 as a failed read, not a signed-out session', async () => {
    disney.state.failNext.push({
      match: (url) => url.pathname.includes('graphql'),
      status: 403,
      text: '<html>Forbidden</html>',
    });
    expect(await disneyReader.link([], storage())).toEqual({
      ok: false,
      reason: 'read-failed',
    });
  });
});

describe('disneyReader.open', () => {
  it('opens with the stored token, keeping it as the secret', async () => {
    const secret = secretOf();
    const opened = await disneyReader.open(secret, 'profile-koen');
    expect(opened.ok && opened.session.secret).toBe(secret);
  });

  // Only the member's browser can mint another: Sync now
  it('reads a token that has run out, or nearly, as expired, asking Disney+ nothing', async () => {
    for (const expiresAt of [Date.now() - 1000, Date.now() + 60_000]) {
      expect(
        await disneyReader.open(secretOf({ expiresAt }), 'profile-koen'),
      ).toEqual({ ok: false, reason: 'expired' });
    }
    expect(disney.state.calls).toHaveLength(0);
  });

  // Stored before manual sync: a refresh token the server can't use
  it('reads a secret from before manual sync as expired, not as a change', async () => {
    expect(await disneyReader.open('eyJrefresh.token', 'profile-koen')).toEqual(
      { ok: false, reason: 'expired' },
    );
  });

  it('reads a token Disney+ refuses as expired', async () => {
    expect(
      await disneyReader.open(
        secretOf({ accessToken: 'revoked' }),
        'profile-koen',
      ),
    ).toEqual({ ok: false, reason: 'expired' });
  });

  it('refuses a session that now reads another profile', async () => {
    disney.state.sessions.set(ACCESS_TOKEN, 'profile-kids');
    expect(await disneyReader.open(secretOf(), 'profile-koen')).toEqual({
      ok: false,
      reason: 'profile-changed',
    });
  });
});

const MINUTE = 60_000;
const AT = Date.parse('2025-03-08T18:00:00Z');
const iso = (at: number) => new Date(at).toISOString().replace('.000', '');
const FINISHED = { percent: 100, playhead: 0, secondsRemaining: 0 };
const FLOOR = { percent: 3, playhead: 0, secondsRemaining: 0 };

/**
 * Every page of a run, the way the sync loop reads them: a step that only
 * listed the catalogue hands over (`walking`), and the next step opens anew
 */
const readAll = async (
  budget = Number.POSITIVE_INFINITY,
  { profileId = 'profile-koen', secret = secretOf() } = {},
) => {
  const entries: HistoryEntry[] = [];
  const pages: PageRead[] = [];
  let page = 0;
  let from: PageCursor | null | undefined;
  for (let step = 0; step < 50; step++) {
    const opened = await disneyReader.open(secret, profileId);
    if (!opened.ok) {
      return opened;
    }
    let left = budget;
    for (;;) {
      const read = await opened.session.readPage(page, {
        from,
        hasTime: () => left-- > 0,
      });
      if (!read.ok) {
        return read;
      }
      pages.push(read);
      if ('walking' in read) {
        from = read.walking;
        break;
      }
      entries.push(...read.page.entries);
      if (!read.page.more) {
        return { entries, pages };
      }
      from = read.next;
      page += 1;
    }
  }
  throw new Error('never read to the end');
};

const entriesOf = (read: Awaited<ReturnType<typeof readAll>>) =>
  'entries' in read ? read.entries : [];

describe('disneyReader’s history', () => {
  beforeEach(() => {
    disney.seedNavigation();
  });

  // A kids profile's pages list fewer titles: stored for the market, they
  // would shrink every member's history
  it('never stores the market’s catalogue from a kids profile', async () => {
    disney.addSeries('series-bear', 'The Bear', [2]);
    disney.state.sessions.set('kids-token', 'profile-kids');
    const kids = {
      profileId: 'profile-kids',
      secret: secretOf({ accessToken: 'kids-token', kids: true }),
    };
    expect(await readAll(undefined, kids)).toMatchObject({ entries: [] });
    expect(await getCacheItem('disney:catalogue:GB')).toBeUndefined();
    const listed = disney.callsTo('/globalNav').length;
    await readAll();
    expect(disney.callsTo('/globalNav').length).toBe(listed + 1);
    // The market's list, once there, serves the kids profile too
    await readAll(undefined, kids);
    expect(disney.callsTo('/globalNav').length).toBe(listed + 1);
  });

  it('reads finished episodes and films from the whole catalogue, newest first', async () => {
    const bear = disney.addSeries('series-bear', 'The Bear', [3, 2]);
    disney.addToHome(filmTile('film-up', 'Up'));
    const [first, second] = bear.seasons[0]?.episodes ?? [];
    const later = bear.seasons[1]?.episodes[0];
    disney.play(first?.pid ?? '', { ...FINISHED, timestamp: iso(AT) });
    disney.play(second?.pid ?? '', {
      ...FINISHED,
      timestamp: iso(AT + 30 * MINUTE),
    });
    disney.play(later?.pid ?? '', {
      ...FINISHED,
      timestamp: '2025-04-01T20:00:00.123Z',
    });
    disney.play(pidOf('film-up'), { ...FINISHED, timestamp: iso(AT - MINUTE) });
    expect(entriesOf(await readAll())).toEqual([
      {
        key: 'series-bear-s2e1',
        row: {
          episode: 1,
          index: 0,
          season: 2,
          title: 'The Bear',
          watchedAt: Date.parse('2025-04-01T20:00:00.123Z'),
          watchProvider: 'Disney+',
        },
        watchedAt: Date.parse('2025-04-01T20:00:00.123Z'),
      },
      expect.objectContaining({
        key: 'series-bear-s1e2',
        row: expect.objectContaining({ episode: 2, season: 1 }),
      }),
      expect.objectContaining({ key: 'series-bear-s1e1' }),
      // A film is counted, never written
      { key: 'film-up', row: null, watchedAt: AT - MINUTE },
    ]);
  });

  it('asks about 1,000 titles a call', async () => {
    disney.addSeries('series-long', 'Long Runner', [900, 900, 700]);
    const episode =
      disney.state.series.get('series-long')?.seasons[2]?.episodes[699];
    disney.play(episode?.pid ?? '', { ...FINISHED, timestamp: iso(AT) });
    const read = await readAll();
    expect(entriesOf(read).map(({ key }) => key)).toEqual([
      'series-long-s3e700',
    ]);
    const calls = disney.callsTo('/userState');
    expect(calls).toHaveLength(3);
    for (const { body } of calls) {
      expect((body as { pids: string[] }).pids.length).toBeLessThanOrEqual(
        1000,
      );
    }
  });

  // On Home an episode's tile doesn't say its series for sure: its series
  // page does, asked once a run
  it('names an episode found without its series from its series page', async () => {
    // Its series page lists no season: only Home shows the episode
    disney.state.series.set('series-quill', {
      id: 'series-quill',
      name: 'Quill',
      pid: pidOf('series-quill'),
      seasons: [],
    });
    disney.addToHome({
      episode: 1,
      id: 'quill-s1e1',
      kind: 'episode',
      pid: pidOf('quill-s1e1'),
      runtime: 1800,
      season: 1,
      seriesId: 'series-quill',
      title: 'Opening Night',
    });
    disney.addSeries('series-other', 'Other', [1]);
    disney.play(pidOf('quill-s1e1'), { ...FINISHED, timestamp: iso(AT) });
    const entries = entriesOf(await readAll());
    expect(entries).toEqual([
      expect.objectContaining({
        key: 'quill-s1e1',
        row: expect.objectContaining({ episode: 1, season: 1, title: 'Quill' }),
      }),
    ]);
    expect(disney.callsTo('/page/entity-series-quill')).toHaveLength(2);
  });

  it('counts a binge left at the floor, and leaves a lone floor episode for review', async () => {
    const harbour = disney.addSeries('series-h', 'Harbour Lights', [4]);
    const episodes = harbour.seasons[0]?.episodes ?? [];
    // Back to back, 25 minutes each
    for (const [at, episode] of episodes.slice(0, 3).entries()) {
      disney.play(episode.pid, {
        ...FLOOR,
        timestamp: iso(AT + at * 25 * MINUTE),
      });
    }
    // Days later, alone
    disney.play(episodes[3]?.pid ?? '', {
      ...FLOOR,
      timestamp: iso(AT + 5 * 1440 * MINUTE),
    });
    const entries = entriesOf(await readAll());
    expect(
      entries.map(({ key, unfinished }) => [key, unfinished ?? false]),
    ).toEqual([
      ['series-h-s1e4', true],
      ['series-h-s1e3', false],
      ['series-h-s1e2', false],
      ['series-h-s1e1', false],
    ]);
  });

  it('leaves an unfinished film out: nothing to count or suggest', async () => {
    disney.addSeries('series-x', 'X', [1]);
    disney.addToHome(filmTile('film-half', 'Half Watched'));
    disney.play(pidOf('film-half'), {
      percent: 40,
      playhead: 2400,
      secondsRemaining: 3600,
      timestamp: iso(AT),
    });
    expect(entriesOf(await readAll())).toEqual([]);
  });

  it('adds partial plays from Continue Watching, once, and no Watch Next pointer', async () => {
    disney.addSeries('series-x', 'X', [2]);
    const now = Date.now();
    disney.state.continueWatching.push(
      // Not in the catalogue: the feed is its only source
      {
        durationMs: 2_700_000,
        episode: { episode: 4, season: 1, title: 'Low Tide' },
        id: 'cw-lantern',
        lastEngagement: AT,
        percent: 40,
        seriesId: 'series-lantern',
        title: 'The Lantern Keepers',
      },
      // "Watch Next Episode": dated with the request's time
      {
        durationMs: 1_500_000,
        episode: { episode: 2, season: 1, title: 'Next' },
        id: 'cw-next',
        lastEngagement: now,
        percent: 0,
        title: 'X',
      },
    );
    const entries = entriesOf(await readAll());
    expect(entries).toEqual([
      {
        key: 'cw-lantern',
        row: expect.objectContaining({
          episode: 4,
          season: 1,
          title: 'The Lantern Keepers',
        }),
        unfinished: true,
        watchedAt: AT,
      },
    ]);
  });

  it('prefers the dated state to the feed’s date for one play', async () => {
    disney.addSeries('series-x', 'X', [1]);
    disney.state.continueWatching.push({
      durationMs: 2_700_000,
      episode: { episode: 1, season: 1, title: 'X episode 1' },
      id: 'cw-x1',
      lastEngagement: AT + 2 * MINUTE,
      percent: 50,
      title: 'X',
    });
    disney.play('cw-x1', {
      percent: 50,
      playhead: 1350,
      secondsRemaining: 1350,
      timestamp: iso(AT),
    });
    expect(entriesOf(await readAll())).toEqual([
      expect.objectContaining({ key: 'cw-x1', watchedAt: AT }),
    ]);
  });

  // Whether the feed's ids are pids was never measured
  it('keeps the feed’s own dates when userState refuses its ids', async () => {
    disney.addSeries('series-x', 'X', [1]);
    disney.state.continueWatching.push({
      durationMs: 2_700_000,
      episode: { episode: 2, season: 1, title: 'Low Tide' },
      id: 'cw-lantern',
      lastEngagement: AT,
      percent: 40,
      title: 'The Lantern Keepers',
    });
    disney.state.failNext.push({
      match: (url, body) =>
        url.pathname.endsWith('/userState') &&
        JSON.stringify(body).includes('cw-lantern'),
      status: 400,
      text: '{"errors":[{"code":"bad.request"}]}',
    });
    expect(entriesOf(await readAll())).toEqual([
      expect.objectContaining({
        key: 'cw-lantern',
        unfinished: true,
        watchedAt: AT,
      }),
    ]);
  });

  // The explore pages send "3"; the feed may too
  it('reads the feed’s season and episode numbers sent as text', async () => {
    disney.addSeries('series-x', 'X', [1]);
    disney.state.failNext.push({
      match: (url) => url.pathname.endsWith('/partner/continueWatching'),
      status: 200,
      text: JSON.stringify({
        data: {
          continueWatching: {
            items: [
              {
                durationMs: 2_700_000,
                episodicMetadata: {
                  episodeNumber: '2',
                  episodeTitle: 'Low Tide',
                  seasonNumber: '1',
                },
                id: 'cw-lantern',
                title: 'The Lantern Keepers',
                type: 'episode',
                watchHistory: {
                  lastEngagementEpochMs: AT,
                  progressPercentage: 40,
                },
              },
            ],
          },
        },
      }),
    });
    expect(entriesOf(await readAll())).toEqual([
      expect.objectContaining({
        key: 'cw-lantern',
        row: expect.objectContaining({ episode: 2, season: 1 }),
      }),
    ]);
  });

  it('keeps two films that share a name: each has its own pid', async () => {
    disney.addSeries('series-x', 'X', [1]);
    disney.addToHome(
      filmTile('film-orchard-1971', 'The Glass Orchard'),
      filmTile('film-orchard-2019', 'The Glass Orchard'),
    );
    disney.play(pidOf('film-orchard-1971'), {
      ...FINISHED,
      timestamp: iso(AT),
    });
    disney.play(pidOf('film-orchard-2019'), {
      ...FINISHED,
      timestamp: iso(AT + MINUTE),
    });
    expect(entriesOf(await readAll()).map(({ key }) => key)).toEqual([
      'film-orchard-2019',
      'film-orchard-1971',
    ]);
  });

  // The feed's date runs about two minutes off the state's for one play
  it('counts an episode once when the feed and the catalogue both have it', async () => {
    const x = disney.addSeries('series-x', 'X', [1]);
    disney.play(x.seasons[0]?.episodes[0]?.pid ?? '', {
      percent: 50,
      playhead: 750,
      secondsRemaining: 750,
      timestamp: iso(AT),
    });
    disney.state.continueWatching.push({
      durationMs: 1_500_000,
      episode: { episode: 1, season: 1, title: 'X episode 1' },
      id: 'cw-other-id',
      lastEngagement: AT + 2 * MINUTE,
      percent: 50,
      title: 'X',
    });
    expect(entriesOf(await readAll())).toEqual([
      expect.objectContaining({ key: 'series-x-s1e1', watchedAt: AT }),
    ]);
  });

  it('pages 50 plays at a time, newest first across pages', async () => {
    const big = disney.addSeries('series-big', 'Big', [120]);
    for (const [at, episode] of (big.seasons[0]?.episodes ?? []).entries()) {
      disney.play(episode.pid, {
        ...FINISHED,
        timestamp: iso(AT + at * 1440 * MINUTE),
      });
    }
    const read = await readAll();
    const entries = entriesOf(read);
    expect(entries).toHaveLength(120);
    expect(entries[0]?.key).toBe('series-big-s1e120');
    expect(entries[119]?.key).toBe('series-big-s1e1');
    const pages =
      'pages' in read
        ? read.pages.flatMap((page) =>
            'page' in page ? [page.page.entries.length] : [],
          )
        : [];
    expect(pages).toEqual([50, 50, 20]);
  });

  // Each step reads every state anew: a page by position would shift
  it('reads on after the last play handed out, though one went between steps', async () => {
    const big = disney.addSeries('series-big', 'Big', [60]);
    const episodes = big.seasons[0]?.episodes ?? [];
    for (const [at, episode] of episodes.entries()) {
      disney.play(episode.pid, {
        ...FINISHED,
        timestamp: iso(AT + at * 1440 * MINUTE),
      });
    }
    const first = await readAll();
    const [page0] =
      'pages' in first ? first.pages.filter((read) => 'page' in read) : [];
    const next = page0 && 'next' in page0 ? page0.next : undefined;
    // Newest first: e60 down to e11 on the first page; e59 goes
    disney.state.states.delete(episodes[58]?.pid ?? '');
    const opened = await disneyReader.open(secretOf(), 'profile-koen');
    const second = opened.ok
      ? await opened.session.readPage(1, { from: next, hasTime: () => true })
      : opened;
    expect(
      second.ok && 'page' in second
        ? second.page.entries.map(({ key }) => key)
        : second,
    ).toEqual(
      Array.from({ length: 10 }, (_, at) => `series-big-s1e${10 - at}`),
    );
  });

  // Every state is asked again in the next step: the sync counts such
  // steps, so a service too slow for one can't loop
  it('says a step out of time past the catalogue kept nothing, and where the run was', async () => {
    const big = disney.addSeries('series-big', 'Big', [60]);
    for (const [at, episode] of (big.seasons[0]?.episodes ?? []).entries()) {
      disney.play(episode.pid, {
        ...FINISHED,
        timestamp: iso(AT + at * 1440 * MINUTE),
      });
    }
    const first = await readAll();
    const [page0] =
      'pages' in first ? first.pages.filter((read) => 'page' in read) : [];
    const next = page0 && 'next' in page0 ? page0.next : undefined;
    const opened = await disneyReader.open(secretOf(), 'profile-koen');
    expect(
      opened.ok &&
        (await opened.session.readPage(1, {
          from: next,
          hasTime: () => false,
        })),
    ).toEqual({ ok: true, stalled: true, walking: next });
  });

  it('hands over to a fresh step while the catalogue is listed', async () => {
    disney.addSeries('series-x', 'X', [1]);
    const read = await readAll(3);
    expect('pages' in read && read.pages[0]).toEqual({
      ok: true,
      walking: { page: 0, token: 'top' },
    });
  });

  it('reads no states for any title as changed, never as nothing watched', async () => {
    disney.addSeries('series-x', 'X', [2]);
    disney.state.failNext.push({
      match: (url) => url.pathname.endsWith('/userState'),
      status: 200,
      text: JSON.stringify({ data: { entityStates: {} } }),
    });
    expect(await readAll()).toEqual({ ok: false, reason: 'changed' });
  });

  // The token ran out (or was revoked) mid-run: only the member's next Sync
  // now mints another, and the run carries on from its checkpoint then
  it('is expired, not signed out, when a read is refused with a 401', async () => {
    disney.addSeries('series-x', 'X', [2]);
    disney.state.failNext.push({
      match: (url) => url.pathname.endsWith('/userState'),
      status: 401,
      text: '{"errors":[{"code":"access-token.invalid"}]}',
    });
    expect(await readAll()).toEqual({ ok: false, reason: 'expired' });
  });

  it('is unavailable when the states service is down', async () => {
    disney.addSeries('series-x', 'X', [2]);
    for (let n = 0; n < 2; n++) {
      disney.state.failNext.push({
        match: (url) => url.pathname.endsWith('/userState'),
        status: 503,
        text: '',
      });
    }
    expect(await readAll()).toMatchObject({
      ok: false,
      reason: 'unavailable',
    });
  });
});
