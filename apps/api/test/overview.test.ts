import { type Overview, UpdatedSeriesPrefsSchema } from '@tvseri.es/schemas';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readAnswer, readOverview } from './answer';
import { db } from './db';
import { onTmdb, requestedUrls, resetRequests } from './fakeHttp';
import { fakeShow } from './fixtures/tmdb';
import { measureRounds } from './readRounds';
import { request } from './request';
import { seedUser, USER_ID } from './seed';

const pad = (value: number) => String(value).padStart(2, '0');

const listItem = (list: string, id: number, createdAt: number) => ({
  createdAt,
  gsi1pk: `LIST#${USER_ID}#${list}`,
  gsi1sk: `show ${id}`,
  gsi2pk: `LIST#${USER_ID}#${list}`,
  gsi2sk: createdAt,
  id,
  pk: `USER#${USER_ID}`,
  posterPath: `/p${id}.jpg`,
  sk: `LIST#${list}#ITEM#${id}`,
  slug: `show-${id}`,
  title: `Show ${id}`,
});

const watched = (
  seriesId: number,
  episodes: ReadonlyArray<readonly [number, number]>,
  at = '2026-11-10T20:00:00Z',
) =>
  db.seed(
    'Watched',
    episodes.map(([season, episode], index) => ({
      episodeNumber: episode,
      gsi1pk: `USER#${USER_ID}#SERIES#${seriesId}`,
      gsi1sk: `S${pad(season)}#E${pad(episode)}`,
      pk: `USER#${USER_ID}`,
      seasonNumber: season,
      seriesId,
      sk: `SERIES#${seriesId}#S${pad(season)}#E${pad(episode)}`,
      userId: USER_ID,
      watchedAt: Date.parse(at) + index * 1000,
    })),
  );

const range = (season: number, from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => [season, from + i] as const);

const episode = (season: number, number: number, airDate: string) => ({
  air_date: airDate,
  episode_number: number,
  id: season * 100 + number,
  name: 'E',
  season_number: season,
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-12T12:00:00Z'));
});

const setup = () => {
  seedUser({ country: 'NL' });
  // 1: season 2 fully aired a week ago (TMDB marks its finale), two
  // episodes left; its lengths vary
  fakeShow({
    extra: {
      last_episode_to_air: {
        ...episode(2, 4, '2026-11-05'),
        episode_type: 'finale',
      },
    },
    id: 1,
    seasons: [
      { airDate: '2025-01-01', episodes: 4 },
      { airDate: '2026-10-01', episodes: 4, runtimes: [40, 34, 38, 52] },
    ],
    status: 'Returning Series',
  });
  // 2: four waiting, season 2 premieres in 8 days
  fakeShow({
    extra: { next_episode_to_air: episode(2, 1, '2026-11-20') },
    id: 2,
    seasons: [
      { airDate: '2026-08-01', episodes: 6 },
      { airDate: '2026-11-20', aired: 0, episodes: 8 },
    ],
    status: 'Returning Series',
  });
  onTmdb('/tv/2/season/2', {
    episodes: [1, 2, 3].map((n) => episode(2, n, '2026-11-20')),
    id: 202,
    season_number: 2,
  });
  onTmdb('/tv/2/watch/providers', {
    results: {
      NL: {
        flatrate: [
          {
            display_priority: 1,
            logo_path: '/n.png',
            provider_id: 8,
            provider_name: 'Netflix',
          },
        ],
      },
    },
  });
  // 3: not watched for 120 days
  fakeShow({ id: 3, seasons: [{ airDate: '2026-01-01', episodes: 6 }] });
  // 6: stopped
  fakeShow({ id: 6, seasons: [{ airDate: '2026-10-01', episodes: 4 }] });
  // 4: on the watchlist, next episode in 3 days
  fakeShow({
    extra: { next_episode_to_air: episode(1, 1, '2026-11-15') },
    id: 4,
    seasons: [{ airDate: '2026-11-15', aired: 0, episodes: 8 }],
    status: 'Returning Series',
  });
  // 5: finished, back in 20 days
  fakeShow({
    extra: {
      last_episode_to_air: episode(1, 8, '2025-06-01'),
      next_episode_to_air: episode(2, 1, '2026-12-02'),
    },
    id: 5,
    seasons: [
      { airDate: '2025-04-01', episodes: 8 },
      { airDate: '2026-12-02', aired: 0, episodes: 8 },
    ],
    status: 'Returning Series',
  });
  db.seed('Lists', [
    listItem('IN_PROGRESS', 1, 500),
    listItem('IN_PROGRESS', 2, 400),
    listItem('IN_PROGRESS', 3, 300),
    listItem('IN_PROGRESS', 6, 200),
    listItem('WATCHLIST', 4, 100),
    listItem('WATCHED', 5, 100),
    {
      paused: 'stop',
      pausedAt: 1,
      pk: `USER#${USER_ID}`,
      seriesId: 6,
      sk: 'PREF#SERIES#6',
    },
  ]);
  watched(1, [...range(1, 1, 4), ...range(2, 1, 2)]);
  watched(2, range(1, 1, 2));
  watched(3, range(1, 1, 3), '2026-07-15T20:00:00Z');
  watched(6, range(1, 1, 1));
};

describe('profile overview', () => {
  it('a show waiting for the full season leaves Up next and keeps one ticket: its binge day', async () => {
    setup();
    // 7: S2 airs weekly from Fri Sep 25, seven out; all ten out Fri Nov 27
    fakeShow({
      extra: {
        last_episode_to_air: episode(2, 7, '2026-11-06'),
        next_episode_to_air: episode(2, 8, '2026-11-13'),
      },
      id: 7,
      seasons: [
        { airDate: '2025-01-01', episodes: 4, finale: true },
        { airDate: '2026-09-25', episodes: 10, finale: true },
      ],
      status: 'Returning Series',
    });
    db.seed('Lists', [listItem('IN_PROGRESS', 7, 600)]);
    watched(7, range(1, 1, 4));
    const read = async () =>
      (await readOverview(await request('/me/overview', { as: USER_ID }))) as {
        upNext: Array<{ seriesId: number }>;
        comingUp: Array<Record<string, unknown>>;
      };
    expect((await read()).upNext.map((item) => item.seriesId)).toContain(7);

    const waited = await request('/me/series/7/prefs', {
      as: USER_ID,
      body: { waitSeason: 2 },
      method: 'PATCH',
    });
    expect(await readAnswer(waited, UpdatedSeriesPrefsSchema)).toMatchObject({
      waitSeason: { season: 2, until: '2026-11-27' },
    });

    const overview = await read();
    expect(overview.upNext.map((item) => item.seriesId)).not.toContain(7);
    expect(overview.comingUp.filter((ticket) => ticket.seriesId === 7)).toEqual(
      [
        expect.objectContaining({
          allOut: { count: 10, date: '2026-11-27' },
          date: '2026-11-27',
          episode: 10,
          kind: 'season-finale',
          waiting: {},
        }),
      ],
    );
  });

  it('a wait whose binge day is past Coming up’s 30 days is a Later row, not a ticket', async () => {
    setup();
    // 8: S2 airs weekly from Fri Oct 30, two out; all twelve out Fri Jan 15
    fakeShow({
      extra: {
        last_episode_to_air: episode(2, 2, '2026-11-06'),
        next_episode_to_air: episode(2, 3, '2026-11-13'),
      },
      id: 8,
      seasons: [
        { airDate: '2025-01-01', episodes: 4, finale: true },
        { airDate: '2026-10-30', episodes: 12, finale: true },
      ],
      status: 'Returning Series',
    });
    db.seed('Lists', [listItem('IN_PROGRESS', 8, 600)]);
    watched(8, range(1, 1, 4));
    await request('/me/series/8/prefs', {
      as: USER_ID,
      body: { waitSeason: 2 },
      method: 'PATCH',
    });

    const { comingUp, heldLater } = (await readOverview(
      await request('/me/overview', { as: USER_ID }),
    )) as Overview;

    expect(heldLater).toEqual([
      {
        count: 12,
        date: '2027-01-15',
        posterImage: expect.any(String),
        season: 2,
        seriesId: 8,
        since: Date.now(),
        slug: 'show-8',
        title: 'Show 8',
      },
    ]);
    expect(comingUp.filter((ticket) => ticket.seriesId === 8)).toEqual([]);
  });

  it("builds every block from the viewer's in-progress shows", async () => {
    setup();

    const response = await request('/me/overview', { as: USER_ID });

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    const overview = (await readOverview(response)) as {
      upNext: Array<Record<string, unknown>>;
      almostDone: { items: Array<Record<string, unknown>> };
      outNow: Array<Record<string, unknown>>;
      catchingUp: Array<Record<string, unknown>>;
      paused: Array<Record<string, unknown>>;
    };

    expect(overview.upNext.map((item) => [item.seriesId, item.code])).toEqual([
      [1, 'S02E03'],
      [2, 'S01E03'],
      [3, 'S01E04'],
    ]);
    // time left sums the episodes' own runtimes (38 + 52), as the show page
    expect(overview.upNext[0]).toMatchObject({
      episodeTitle: 'Episode 3',
      runtime: 38,
      seasonRuntimes: [40, 34, 38, 52],
      seasonTotal: 4,
      seasonWatched: 2,
      timeLeftMinutes: 90,
      toWatch: 2,
    });
    expect(overview.almostDone.items).toEqual([
      expect.objectContaining({
        code: 'S02E03',
        seriesId: 1,
        timeLeftMinutes: 90,
        toGo: 2,
      }),
    ]);
    expect(overview.outNow).toEqual([
      expect.objectContaining({
        code: 'S02E04',
        kind: 'episode',
        runtimeMinutes: 52,
        seriesId: 1,
      }),
    ]);
    expect(overview.catchingUp).toEqual([
      expect.objectContaining({
        runway: {
          date: '2026-11-20',
          daysToGo: 8,
          season: 2,
          state: 'upcoming',
        },
        seriesId: 2,
        waiting: 4,
      }),
      expect.objectContaining({ runway: null, seriesId: 3, waiting: 3 }),
    ]);
    expect(overview.paused).toEqual([
      expect.objectContaining({ lastWatchedCode: 'S01E03', seriesId: 3 }),
    ]);
  });

  it('has the tickets of the next 30 days: in progress, watchlist and finished shows', async () => {
    setup();

    const { comingUp } = (await readOverview(
      await request('/me/overview', { as: USER_ID }),
    )) as { comingUp: Array<Record<string, unknown>> };

    expect(
      comingUp.map((ticket) => [ticket.seriesId, ticket.kind, ticket.daysToGo]),
    ).toEqual([
      [4, 'season-premiere', 3],
      [2, 'season-premiere', 8],
      [5, 'season-premiere', 20],
    ]);
    expect(comingUp[0]).toMatchObject({ onWatchlist: true });
    expect(comingUp[1]).toMatchObject({
      provider: {
        logoImage: expect.stringContaining('/n.png'),
        name: 'Netflix',
      },
      release: 'full-season',
    });
  });

  it("gives a ticket its service in the web's region when no country is saved, and an episode its release", async () => {
    seedUser();
    fakeShow({
      extra: { next_episode_to_air: episode(1, 3, '2026-11-19') },
      id: 7,
      seasons: [{ airDate: '2026-11-05', aired: 2, episodes: 6 }],
      status: 'Returning Series',
    });
    onTmdb('/tv/7/watch/providers', {
      results: {
        NL: {
          flatrate: [
            { logo_path: '/n.png', provider_id: 8, provider_name: 'Netflix' },
          ],
        },
      },
    });
    db.seed('Lists', [listItem('IN_PROGRESS', 7, 100)]);
    watched(7, range(1, 1, 2));
    resetRequests();

    const { comingUp } = (await readOverview(
      await request('/me/overview?region=NL', { as: USER_ID }),
    )) as { comingUp: Array<Record<string, unknown>> };

    expect(comingUp).toEqual([
      expect.objectContaining({
        kind: 'episode',
        provider: {
          logoImage: expect.stringContaining('/n.png'),
          name: 'Netflix',
        },
        release: 'weekly',
        seriesId: 7,
      }),
    ]);
    // its last episodes aren't dated: plain "Weekly", no day all of it is out
    expect(comingUp[0]).not.toHaveProperty('allOut');
  });

  it('caps the TMDB calls a cold view makes for its episode tickets’ seasons; never a premiere’s', async () => {
    seedUser({ country: 'NL' });
    // seven watchlist shows mid-season 2, an episode each within the week
    // (their season isn't Up next's, so only the ticket reads it)
    const airing = [21, 22, 23, 24, 25, 26, 27];
    for (const [index, id] of airing.entries()) {
      fakeShow({
        extra: {
          last_episode_to_air: episode(2, 3, '2026-11-06'),
          next_episode_to_air: episode(2, 4, `2026-11-${13 + index}`),
        },
        id,
        seasons: [
          { airDate: '2025-01-01', episodes: 8 },
          { airDate: '2026-10-23', aired: 3, episodes: 8 },
        ],
        status: 'Returning Series',
      });
    }
    // two premieres after them: one weekly, one all on one day
    for (const id of [31, 32]) {
      fakeShow({
        extra: { next_episode_to_air: episode(1, 1, `2026-11-${id - 9}`) },
        id,
        seasons: [{ airDate: `2026-11-${id - 9}`, aired: 0, episodes: 6 }],
        status: 'Returning Series',
      });
    }
    onTmdb('/tv/32/season/1', {
      episodes: [1, 2, 3, 4, 5, 6].map((n) => episode(1, n, '2026-11-23')),
      id: 3201,
      season_number: 1,
    });
    db.seed(
      'Lists',
      [...airing, 31, 32].map((id) => listItem('WATCHLIST', id, id)),
    );
    const view = async () =>
      (
        (await readOverview(
          await request('/me/overview', { as: USER_ID }),
        )) as {
          comingUp: Array<Record<string, unknown>>;
        }
      ).comingUp;
    const seasonCalls = () =>
      requestedUrls().filter((url) => url.pathname.includes('/season/')).length;
    const premieres = (tickets: Array<Record<string, unknown>>) =>
      tickets
        .filter((ticket) => ticket.kind === 'season-premiere')
        .map((ticket) => [ticket.seriesId, ticket.release]);

    resetRequests();
    const cold = await view();
    // every premiere read, as before; five of the seven episode seasons
    expect(premieres(cold)).toEqual([
      [31, 'weekly'],
      [32, 'full-season'],
    ]);
    expect(seasonCalls()).toBe(7);

    resetRequests();
    await view();
    expect(seasonCalls()).toBe(2);
  });

  it('names the day all of a weekly season is out on every ticket, held or not', async () => {
    seedUser({ country: 'NL' });
    // 7: S2 airs weekly from Fri Sep 25, seven out; all ten out Fri Nov 27
    fakeShow({
      extra: {
        last_episode_to_air: episode(2, 7, '2026-11-06'),
        next_episode_to_air: episode(2, 8, '2026-11-13'),
      },
      id: 7,
      seasons: [
        { airDate: '2025-01-01', episodes: 4, finale: true },
        { airDate: '2026-09-25', episodes: 10, finale: true },
      ],
      status: 'Returning Series',
    });
    // 8: on the watchlist, its last episode (the finale) airs tomorrow
    fakeShow({
      extra: {
        last_episode_to_air: episode(1, 9, '2026-11-06'),
        next_episode_to_air: episode(1, 10, '2026-11-13'),
      },
      id: 8,
      seasons: [{ airDate: '2026-09-11', episodes: 10, finale: true }],
      status: 'Returning Series',
    });
    db.seed('Lists', [
      listItem('IN_PROGRESS', 7, 200),
      listItem('WATCHLIST', 8, 100),
    ]);
    watched(7, range(1, 1, 4));

    const { comingUp } = (await readOverview(
      await request('/me/overview', { as: USER_ID }),
    )) as { comingUp: Array<Record<string, unknown>> };

    // both on Nov 13: by show
    const bySeries = [...comingUp].sort(
      (a, b) => Number(a.seriesId) - Number(b.seriesId),
    );
    expect(bySeries).toEqual([
      expect.objectContaining({
        allOut: { count: 10, date: '2026-11-27' },
        kind: 'episode',
        release: 'weekly',
        seriesId: 7,
      }),
      expect.objectContaining({
        allOut: { count: 10, date: '2026-11-13' },
        date: '2026-11-13',
        kind: 'season-finale',
        seriesId: 8,
      }),
    ]);
    expect(bySeries[1]).not.toHaveProperty('waiting');
  });

  it('leaves a stopped show out of every block', async () => {
    setup();

    const overview = (await readOverview(
      await request('/me/overview', { as: USER_ID }),
    )) as Record<string, Array<{ seriesId: number }>>;

    for (const block of [
      'upNext',
      'outNow',
      'catchingUp',
      'comingUp',
      'paused',
    ]) {
      expect(overview[block]?.map((item) => item.seriesId)).not.toContain(6);
    }
  });

  it('a caught-up show stopped before its next season leaves Coming up (“not going on with S2”)', async () => {
    setup();
    const tickets = async () =>
      (
        (await readOverview(
          await request('/me/overview', { as: USER_ID }),
        )) as {
          comingUp: Array<{ seriesId: number }>;
        }
      ).comingUp.map((ticket) => ticket.seriesId);
    // 5: finished, back in 20 days
    expect(await tickets()).toContain(5);
    db.seed('Lists', [
      {
        paused: 'stop',
        pausedAt: 1,
        pk: `USER#${USER_ID}`,
        seriesId: 5,
        sk: 'PREF#SERIES#5',
        stoppedAt: { at: 1, code: 'S01E08' },
      },
    ]);
    expect(await tickets()).not.toContain(5);
  });

  it('says when a show it follows has a date past its 30 days, which only the calendar shows', async () => {
    seedUser();
    // 7: on the watchlist, back in 45 days
    fakeShow({
      extra: { next_episode_to_air: episode(2, 1, '2026-12-27') },
      id: 7,
      seasons: [
        { airDate: '2025-04-01', episodes: 8 },
        { airDate: '2026-12-27', aired: 0, episodes: 8 },
      ],
      status: 'Returning Series',
    });
    db.seed('Lists', [listItem('WATCHLIST', 7, 100)]);

    const overview = (await readOverview(
      await request('/me/overview', { as: USER_ID }),
    )) as { comingUp: unknown[]; datedLater: boolean };

    expect(overview.comingUp).toEqual([]);
    expect(overview.datedLater).toBe(true);
  });

  it('leaves a stopped show’s later date out of it', async () => {
    seedUser();
    // 8: in progress but stopped, back in 40 days
    fakeShow({
      extra: { next_episode_to_air: episode(2, 1, '2026-12-22') },
      id: 8,
      seasons: [
        { airDate: '2025-04-01', episodes: 8 },
        { airDate: '2026-12-22', aired: 0, episodes: 8 },
      ],
      status: 'Returning Series',
    });
    db.seed('Lists', [
      listItem('IN_PROGRESS', 8, 100),
      {
        paused: 'stop',
        pausedAt: 1,
        pk: `USER#${USER_ID}`,
        seriesId: 8,
        sk: 'PREF#SERIES#8',
      },
    ]);
    watched(8, range(1, 1, 8));

    const overview = (await readOverview(
      await request('/me/overview', { as: USER_ID }),
    )) as { datedLater: boolean };

    expect(overview.datedLater).toBe(false);
  });

  it('finds a paused show among every In progress show, past the ones Up next reads', async () => {
    setup();
    // 60 shows watched since: show 3 (120 days ago) is the 61st most recent
    const ids = Array.from({ length: 60 }, (_, index) => 100 + index);
    for (const id of ids) {
      fakeShow({ id, seasons: [{ airDate: '2026-01-01', episodes: 10 }] });
      watched(id, range(1, 1, 3));
    }
    db.seed(
      'Lists',
      ids.map((id, index) => listItem('IN_PROGRESS', id, 10_000 - index)),
    );

    const { paused, upNext } = (await readOverview(
      await request('/me/overview', { as: USER_ID }),
    )) as {
      paused: Array<Record<string, unknown>>;
      upNext: Array<Record<string, unknown>>;
    };

    expect(upNext.some((item) => item.seriesId === 3)).toBe(false);
    expect(paused).toEqual([
      expect.objectContaining({ lastWatchedCode: 'S01E03', seriesId: 3 }),
    ]);
  });

  it('reads the stale shows past the first 60 in batches, with at most 10 TMDB calls', async () => {
    seedUser();
    // 60 recent shows, then 30 stale ones: none has facts stored yet
    const recent = Array.from({ length: 60 }, (_, index) => 300 + index);
    const stale = Array.from({ length: 30 }, (_, index) => 400 + index);
    for (const id of [...recent, ...stale]) {
      fakeShow({ id, seasons: [{ airDate: '2026-01-01', episodes: 10 }] });
    }
    for (const id of recent) watched(id, range(1, 1, 3));
    for (const id of stale) {
      watched(id, range(1, 1, 3), '2026-06-01T20:00:00Z');
    }
    db.seed('Lists', [
      ...recent.map((id, index) =>
        listItem('IN_PROGRESS', id, Date.parse('2026-11-10') - index),
      ),
      ...stale.map((id, index) =>
        listItem('IN_PROGRESS', id, Date.parse('2026-06-01') - index),
      ),
    ]);
    const staleFacts = () =>
      requestedUrls().filter((url) =>
        stale.some((id) => new URL(url).pathname === `/3/tv/${id}`),
      ).length;

    resetRequests();
    const cold = (await readOverview(
      await request('/me/overview', { as: USER_ID }),
    )) as { paused: Array<Record<string, unknown>> };
    expect(staleFacts()).toBe(10);
    expect(cold.paused).toHaveLength(10);

    // Later views fill the rest in, 10 at a time
    resetRequests();
    await request('/me/overview', { as: USER_ID });
    expect(staleFacts()).toBe(10);
  });

  it('does not call a show back from a mid-season break Paused', async () => {
    setup();
    // E1–E8 watched in July; after a break E9 aired 20 days ago, E11 yesterday
    fakeShow({
      extra: { last_episode_to_air: episode(1, 11, '2026-11-11') },
      id: 7,
      seasons: [{ airDate: '2026-05-01', episodes: 16 }],
      status: 'Returning Series',
    });
    onTmdb('/tv/7/season/1', {
      episodes: Array.from({ length: 16 }, (_, index) =>
        episode(1, index + 1, index < 8 ? '2026-06-01' : '2026-10-23'),
      ),
      id: 701,
      season_number: 1,
    });
    db.seed('Lists', [listItem('IN_PROGRESS', 7, 250)]);
    watched(7, range(1, 1, 8), '2026-07-01T20:00:00Z');

    const { paused } = (await readOverview(
      await request('/me/overview', { as: USER_ID }),
    )) as { paused: Array<Record<string, unknown>> };

    expect(paused.map((item) => item.seriesId)).toEqual([3]);
  });

  it('is empty for a viewer with nothing in progress', async () => {
    seedUser();

    const response = await request('/me/overview', { as: USER_ID });

    expect(await readOverview(response)).toEqual({
      almostDone: { closest: null, items: [] },
      catchingUp: [],
      comingUp: [],
      datedLater: false,
      heldLater: [],
      outNow: [],
      paused: [],
      upNext: [],
      waitingFor: { items: [] },
    });
  });

  it('needs a signed-in viewer', async () => {
    expect((await request('/me/overview')).status).toBe(401);
  });
});

describe('Up next only (Home: ?view=up-next)', () => {
  it('answers Up next as the full overview does, and leaves the other blocks out', async () => {
    setup();

    const full = (await readOverview(
      await request('/me/overview', { as: USER_ID }),
    )) as { upNext: unknown[] };
    const upNext = (await readOverview(
      await request('/me/overview?view=up-next', { as: USER_ID }),
    )) as Record<string, unknown>;

    expect(upNext.upNext).toEqual(full.upNext);
    expect(upNext).toMatchObject({
      almostDone: { closest: null, items: [] },
      catchingUp: [],
      comingUp: [],
      outNow: [],
      paused: [],
    });
  });

  it('makes no watchlist, finished-show or ticket lookups', async () => {
    setup();

    await request('/me/overview?view=up-next', { as: USER_ID });

    const paths = requestedUrls().map((url) => url.pathname);
    // show 4 is only on the watchlist, show 5 only finished and coming back
    expect(paths.some((path) => path.startsWith('/3/tv/4'))).toBe(false);
    expect(paths.some((path) => path.startsWith('/3/tv/5'))).toBe(false);
    expect(paths.some((path) => path.includes('/watch/providers'))).toBe(false);
  });

  it('refuses an unknown view', async () => {
    seedUser();
    const response = await request('/me/overview?view=everything', {
      as: USER_ID,
    });
    expect(response.status).toBe(400);
  });

  it("keeps the first tiles' episode titles: a warm overview asks TMDB for no season", async () => {
    setup();
    await request('/me/overview?view=up-next', { as: USER_ID });
    resetRequests();

    const again = (await readOverview(
      await request('/me/overview?view=up-next', { as: USER_ID }),
    )) as { upNext: Array<Record<string, unknown>> };

    expect(again.upNext[0]).toMatchObject({ episodeTitle: 'Episode 3' });
    expect(
      requestedUrls().filter((url) => url.pathname.includes('/season/')),
    ).toEqual([]);
  });

  it("reads the first tiles' episode titles beside the runtimes, not after them", async () => {
    setup();
    await request('/me/overview?view=up-next', { as: USER_ID });

    const { result, rounds } = await measureRounds(() =>
      request('/me/overview?view=up-next', { as: USER_ID }),
    );

    expect(result.status).toBe(200);
    // the user (auth); the list; facts, prefs and summaries; each show
    // without a summary (none are built here); then runtimes and the
    // titles' seasons together
    expect(rounds).toBe(5);
  });

  it('reads a 35-show viewer with one query per show and no TMDB call when warm', async () => {
    seedUser({ country: 'NL' });
    const ids = Array.from({ length: 35 }, (_, index) => 100 + index);
    for (const id of ids) {
      fakeShow({ id, seasons: [{ airDate: '2026-01-01', episodes: 10 }] });
    }
    db.seed(
      'Lists',
      ids.map((id, index) => listItem('IN_PROGRESS', id, 1000 - index)),
    );
    for (const id of ids) {
      watched(id, range(1, 1, 3));
    }
    const count = async (path: string) => {
      resetRequests();
      const send = vi.spyOn(db, 'send');
      const response = await request(path, { as: USER_ID });
      expect(response.status).toBe(200);
      const commands = send.mock.calls.map(
        ([command]) => (command as object).constructor.name,
      );
      send.mockRestore();
      const tally: Record<string, number> = {};
      for (const name of commands) {
        tally[name] = (tally[name] ?? 0) + 1;
      }
      return { dynamo: tally, tmdb: requestedUrls().length };
    };

    const cold = await count('/me/overview?view=up-next');
    const warm = await count('/me/overview?view=up-next');
    const fullWarm = await count('/me/overview');
    console.log(JSON.stringify({ cold, fullWarm, warm }));

    // the user record (auth), the list, facts and runtimes in batches, the
    // member's prefs in one query, the 35 shows' episodes one query each (a
    // show's episodes are one gsi1 partition), the three season titles from
    // the cache (the per-show summaries aren't built in this test: one more
    // batch finds none, and each show is then read on its own)
    expect(warm.dynamo.QueryCommand).toBe(37);
    expect(warm.dynamo.BatchGetItemCommand).toBe(3);
    expect(warm.tmdb).toBe(0);
    // cold: each show's facts, its runtimes in the same call (stored for
    // the time left, not read again), three season titles
    expect(cold.tmdb).toBe(35 + 3);
  });
});
