import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type {
  HistoryEntry,
  PageCursor,
  PageRead,
  SweepPlan,
} from '@/lib/connections/reader';
import { getCacheItem } from '@/lib/db/cache';

import {
  DISNEY_CLIENT_KEY_SEEN,
  type FakeDisney,
  fakeDisney,
  filmTile,
  pidOf,
  REFRESH_TOKEN,
} from '../../../test/fakeDisney';
import { disneyReader } from './reader';

vi.mock('@tvseri.es/utils', async (original) => ({
  ...(await original<typeof import('@tvseri.es/utils')>()),
  sleep: async () => {},
}));
vi.mock('@/lib/connections/pace', () => ({
  createPacer: () => async () => {},
}));

let disney: FakeDisney;

const storage = (
  over: Partial<{ profileId: string; refreshToken: string }> = {},
) => ({
  profileId: 'profile-koen',
  refreshToken: REFRESH_TOKEN,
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
  it('refreshes once, names the open profile and keeps the newest refresh token', async () => {
    expect(await disneyReader.link([], storage())).toEqual({
      latest: null,
      ok: true,
      profileId: 'profile-koen',
      profileName: 'Koen',
      secret: 'fake-refresh-1',
      total: null,
    });
    expect(disney.callsTo('/graph/v1/device/graphql')).toHaveLength(1);
  });

  it('sends the refresh as the web app does: the public key and the operation', async () => {
    await disneyReader.link([], storage());
    const [refresh] = disney.callsTo('/graph/v1/device/graphql');
    expect(refresh?.body).toEqual({
      query:
        'mutation refreshToken($input:RefreshTokenInput!){refreshToken(refreshToken:$input){activeSession{sessionId}}}',
      variables: { input: { refreshToken: REFRESH_TOKEN } },
    });
    // The fake answers only with the browser client's key
    expect(DISNEY_CLIENT_KEY_SEEN).toContain('.');
  });

  it('refuses a refresh token Disney+ won’t take as signed out', async () => {
    expect(
      await disneyReader.link([], storage({ refreshToken: 'revoked' })),
    ).toEqual({ ok: false, reason: 'signed-out' });
  });

  it('is signed out without a session from the site’s storage', async () => {
    expect(await disneyReader.link([])).toEqual({
      ok: false,
      reason: 'signed-out',
    });
  });

  // The storage changed between the extension's two reads (a profile switch)
  it('refuses a token that reads another profile than the browser said', async () => {
    disney.state.refreshTokens.set(REFRESH_TOKEN, 'profile-kids');
    expect(await disneyReader.link([], storage())).toEqual({
      ok: false,
      reason: 'read-failed',
    });
  });

  it('is unavailable when Disney+ is down', async () => {
    disney.state.failNext.push(
      {
        match: (url) => url.pathname.includes('graphql'),
        status: 503,
        text: '',
      },
      {
        match: (url) => url.pathname.includes('graphql'),
        status: 503,
        text: '',
      },
    );
    expect(await disneyReader.link([], storage())).toMatchObject({
      ok: false,
      reason: 'unavailable',
    });
  });

  it('reads a refresh answer in another shape as changed', async () => {
    disney.state.failNext.push({
      match: (url) => url.pathname.includes('device/graphql'),
      status: 200,
      text: JSON.stringify({ data: { refreshToken: null } }),
    });
    expect(await disneyReader.link([], storage())).toEqual({
      ok: false,
      reason: 'changed',
    });
  });

  // A rotated client key or a retired app version answers every member
  // alike: only the refresh token's own refusal is signed out
  it.each([
    [
      'the app’s key refused',
      401,
      {
        errors: [{ extensions: { code: 'token.service.unauthorized.client' } }],
      },
    ],
    ['a bare 401', 401, {}],
    [
      'an app version retired',
      400,
      {
        errors: [
          {
            extensions: { code: 'app.version.expired' },
            message: 'Invalid application version',
          },
        ],
      },
    ],
  ])('reads %s as a failed read, not signed out', async (_, status, body) => {
    disney.state.failNext.push({
      match: (url) => url.pathname.includes('device/graphql'),
      status,
      text: JSON.stringify(body),
    });
    expect(await disneyReader.link([], storage())).toEqual({
      ok: false,
      reason: 'read-failed',
    });
  });

  // A WAF or a block on AWS's addresses says nothing about the session
  it('reads a 403 as a failed read, not a signed-out session', async () => {
    disney.state.failNext.push({
      match: (url) => url.pathname.includes('device/graphql'),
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
  it('refreshes and hands the newest refresh token to the sync to store', async () => {
    const opened = await disneyReader.open(REFRESH_TOKEN, 'profile-koen');
    expect(opened.ok && opened.session.secret).toBe('fake-refresh-1');
  });

  // Verified: the old token keeps working, so the browser and the server
  // never sign each other out
  it('still opens with a token the browser has refreshed past', async () => {
    await disneyReader.link([], storage());
    const opened = await disneyReader.open(REFRESH_TOKEN, 'profile-koen');
    expect(opened.ok).toBe(true);
  });

  it('is signed out when the refresh is refused', async () => {
    expect(await disneyReader.open('revoked', 'profile-koen')).toEqual({
      ok: false,
      reason: 'signed-out',
    });
  });

  // The refresh minted a new token before the profile was read: the sync
  // keeps it all the same
  it('refuses a session that now reads another profile', async () => {
    disney.state.refreshTokens.set('kids-token', 'profile-kids');
    expect(await disneyReader.open('kids-token', 'profile-koen')).toEqual({
      ok: false,
      reason: 'profile-changed',
      secret: 'fake-refresh-1',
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
  {
    plan,
    profileId = 'profile-koen',
    token = REFRESH_TOKEN,
  }: Readonly<{ plan?: SweepPlan; profileId?: string; token?: string }> = {},
) => {
  const entries: HistoryEntry[] = [];
  const pages: PageRead[] = [];
  let page = 0;
  let from: PageCursor | null | undefined;
  for (let step = 0; step < 50; step++) {
    const opened = await disneyReader.open(token, profileId, plan);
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
    disney.state.refreshTokens.set('kids-token', 'profile-kids');
    const kids = { profileId: 'profile-kids', token: 'kids-token' };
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
    const opened = await disneyReader.open(REFRESH_TOKEN, 'profile-koen');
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
    const opened = await disneyReader.open(REFRESH_TOKEN, 'profile-koen');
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

  // Only the refresh's refusal is Disney's word on the session: the next
  // open's refresh tells
  it('is unavailable, not signed out, when a read is refused with a 401', async () => {
    disney.addSeries('series-x', 'X', [2]);
    disney.state.failNext.push({
      match: (url) => url.pathname.endsWith('/userState'),
      status: 401,
      text: '{"errors":[{"code":"access-token.invalid"}]}',
    });
    expect(await readAll()).toEqual({ ok: false, reason: 'unavailable' });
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

describe('a nightly Disney+ run', () => {
  const HOUR = 3_600_000;
  const DAY = 24 * HOUR;
  const LISTED_AT = Date.parse('2026-11-20T04:00:00Z');
  /** Past the weekly rebuild: titles listed again keep their first date */
  const NIGHT = LISTED_AT + 8 * DAY;
  const NIGHTLY: SweepPlan = {
    full: false,
    newSince: NIGHT - 3 * DAY,
    shows: ['series-remembered'],
  };
  const statesAsked = (from: number) =>
    disney
      .callsTo('/userState')
      .slice(from)
      .flatMap(({ body }) => (body as { pids: string[] }).pids);

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(LISTED_AT);
    disney.seedNavigation();
    disney.addSeries('series-filler', 'Filler', [900, 900]);
    disney.addSeries('series-remembered', 'Remembered', [3]);
    disney.addSeries('series-watching', 'Watching', [3]);
    disney.addSeries('series-other', 'Other', [3]);
    await readAll();
    vi.setSystemTime(NIGHT);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const pidOfEpisode = (series: string, n: number) =>
    disney.state.series.get(series)?.seasons[0]?.episodes[n - 1]?.pid ?? '';

  it('asks only about its shows, Continue Watching’s and new titles, and finds every play there', async () => {
    disney.play(pidOfEpisode('series-remembered', 2), {
      ...FINISHED,
      timestamp: iso(NIGHT - 5 * HOUR),
    });
    disney.play(pidOfEpisode('series-watching', 1), {
      ...FINISHED,
      timestamp: iso(NIGHT - 4 * HOUR),
    });
    // E2 up next: a Watch Next pointer, dated with the request's time
    disney.state.continueWatching.push({
      durationMs: 1_500_000,
      episode: { episode: 2, season: 1, title: 'Watching episode 2' },
      id: pidOfEpisode('series-watching', 2),
      lastEngagement: NIGHT,
      percent: 0,
      seriesId: 'series-watching',
      title: 'Watching',
    });
    // On Disney+ since the last sync, and watched at once
    disney.addToHome(filmTile('film-new', 'New Film'));
    disney.play(pidOf('film-new'), {
      ...FINISHED,
      timestamp: iso(NIGHT - 2 * HOUR),
    });
    const from = disney.callsTo('/userState').length;
    const read = await readAll(undefined, { plan: NIGHTLY });
    expect(entriesOf(read).map(({ key }) => key)).toEqual([
      'film-new',
      'series-watching-s1e1',
      'series-remembered-s1e2',
    ]);
    expect(disney.callsTo('/userState').length - from).toBe(1);
    expect(new Set(statesAsked(from))).toEqual(
      new Set([
        pidOfEpisode('series-remembered', 1),
        pidOfEpisode('series-remembered', 2),
        pidOfEpisode('series-remembered', 3),
        pidOfEpisode('series-watching', 1),
        pidOfEpisode('series-watching', 2),
        pidOfEpisode('series-watching', 3),
        pidOf('film-new'),
      ]),
    );
  });

  // Whether the feed's page id is the series' own id was never measured:
  // its pid and its series' name place it too
  it.each([
    ['its pid', 'series-watching-unmeasured', 'Unmeasured'],
    ['its series’ name', 'series-watching-unmeasured', 'Watching'],
  ])(
    'places a feed item whose page id names no series by %s',
    async (_, seriesId, title) => {
      disney.play(pidOfEpisode('series-watching', 1), {
        ...FINISHED,
        timestamp: iso(NIGHT - 4 * HOUR),
      });
      disney.state.continueWatching.push({
        durationMs: 1_500_000,
        episode: { episode: 2, season: 1, title: 'Watching episode 2' },
        id:
          title === 'Watching'
            ? 'feed-own-id'
            : pidOfEpisode('series-watching', 2),
        lastEngagement: NIGHT,
        percent: 0,
        seriesId,
        title,
      });
      const read = await readAll(undefined, { plan: NIGHTLY });
      expect(entriesOf(read).map(({ key }) => key)).toEqual([
        'series-watching-s1e1',
      ]);
    },
  );

  it('says which shows it found plays of, for the nights after', async () => {
    disney.play(pidOfEpisode('series-remembered', 1), {
      ...FINISHED,
      timestamp: iso(NIGHT - 5 * HOUR),
    });
    const read = await readAll(undefined, { plan: NIGHTLY });
    const page = ('pages' in read ? read.pages : []).find(
      (each) => 'page' in each,
    );
    expect(page && 'page' in page && page.page.shows).toEqual([
      { at: NIGHT - 5 * HOUR, id: 'series-remembered' },
    ]);
  });

  // The documented lag: a show finished between nights with no Watch Next
  // pointer left is read by the weekly full sweep
  it('leaves a show neither its own nor on Continue Watching to the full sweep', async () => {
    disney.play(pidOfEpisode('series-other', 3), {
      ...FINISHED,
      timestamp: iso(NIGHT - HOUR),
    });
    expect(entriesOf(await readAll(undefined, { plan: NIGHTLY }))).toEqual([]);
    const full = await readAll(undefined, {
      plan: { ...NIGHTLY, full: true },
    });
    expect(entriesOf(full).map(({ key }) => key)).toEqual([
      'series-other-s1e3',
    ]);
  });
});
