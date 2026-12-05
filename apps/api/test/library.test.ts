import { BatchGetItemCommand } from '@aws-sdk/client-dynamodb';
import {
  type LibraryPage,
  LibraryPageSchema,
  LibrarySummarySchema,
} from '@tvseri.es/schemas';
import { toLibraryIds } from '@tvseri.es/utils';
import * as v from 'valibot';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getTasteIds } from '@/lib/db/list';
import { readLibrary } from '@/lib/library';
import { getSeriesFacts } from '@/lib/seriesFacts';
import { computeTaste } from '@/lib/tasteMatch';
import { db } from './db';
import { requestedUrls, resetRequests } from './fakeHttp';
import { fakeShow } from './fixtures/tmdb';
import { episodes, listItem, seedWatched, tmdbEpisode } from './library';
import { markEpisode } from './markEpisode';
import { measureRounds } from './readRounds';
import { measureReads } from './readUnits';
import { request } from './request';
import { OTHER_USER_ID, seedUser, USER_ID } from './seed';

const OWNER = USER_ID;
const VISITOR = OTHER_USER_ID;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-12T12:00:00Z'));
});

/** A list item with its own title (gsi1sk as the API writes it) */
const item = (
  userId: string,
  list: string,
  id: number,
  createdAt: number,
  title = `Show ${id}`,
) => ({
  ...listItem(userId, list, id, createdAt),
  gsi1sk: title.toLowerCase(),
  slug: title.toLowerCase().replace(/\W+/g, '-'),
  title,
});

/** A stop with no place stored (pressed with nothing regular watched) */
const unplacedStop = (userId: string, id: number, pausedAt: number) => ({
  paused: 'stop',
  pausedAt,
  pk: `USER#${userId}`,
  seriesId: id,
  sk: `PREF#SERIES#${id}`,
});

/** A stop recorded at S05E06 (the Remote's Stop) */
const unlistedStop = (userId: string, id: number) => ({
  paused: 'stop',
  pausedAt: 400,
  pk: `USER#${userId}`,
  seriesId: id,
  sk: `PREF#SERIES#${id}`,
  stoppedAt: { at: 400, code: 'S05E06' },
});

/**
 * The owner's library: 1 The Bear (watching), 2 Andor (finished, favourite),
 * 3 The White Lotus (watching), 4 Severance (watching, stopped), 5 11.22.63
 * (finished, resuming soon), 6 A Man on the Inside and 7 Black Doves
 * (watchlist, same date), 8 Élite (watchlist), plus a parked watchlist copy
 * and a `keep` pref that change nothing.
 */
const setup = () => {
  seedUser({ id: OWNER });
  seedUser({ id: VISITOR });
  db.seed('Lists', [
    item(OWNER, 'IN_PROGRESS', 1, 500, 'The Bear'),
    item(OWNER, 'FAVORITES', 1, 40, 'The Bear'),
    item(OWNER, 'WATCHED', 2, 300, 'Andor'),
    item(OWNER, 'FAVORITES', 2, 30, 'Andor'),
    item(OWNER, 'IN_PROGRESS', 3, 700, 'The White Lotus'),
    item(OWNER, 'IN_PROGRESS', 4, 600, 'Severance'),
    item(OWNER, 'WATCHED', 5, 200, '11.22.63'),
    item(OWNER, 'RESUMING_SOON', 5, 200, '11.22.63'),
    item(OWNER, 'WATCHLIST', 6, 120, 'A Man on the Inside'),
    item(OWNER, 'WATCHLIST', 7, 120, 'Black Doves'),
    item(OWNER, 'WATCHLIST', 8, 100, 'Élite'),
    unplacedStop(OWNER, 4, 650),
    { ...unplacedStop(OWNER, 1, 10), paused: 'keep' },
    {
      item: { M: {} },
      parkedAt: 1,
      pk: `USER#${OWNER}`,
      sk: 'PARKED#WATCHLIST#9',
    },
  ]);
};

const shelf = async (
  path: string,
  as: string | undefined = OWNER,
  owner = OWNER,
) => request(`/user/${owner}/library/${path}`, { as });

const page = async (path: string, as: string = OWNER, owner = OWNER) => {
  const response = await shelf(path, as, owner);
  expect(response.status).toBe(200);
  expect(response.headers.get('cache-control')).toBe('private, no-store');
  return v.parse(LibraryPageSchema, await response.json());
};

/** Write commands sent to these tables since the test began */
const writesTo = (tables: ReadonlyArray<string>) =>
  db.calls.filter(
    (command) =>
      /Put|Update|Delete|Write/.test(command.constructor.name) &&
      tables.some((table) =>
        JSON.stringify(command.input).includes(`"${table}"`),
      ),
  );

const ids = (result: LibraryPage) => result.items.map((entry) => entry.id);

describe('GET /user/:id/library (shelf counts)', () => {
  it('counts every shelf, the same for owner and visitor', async () => {
    setup();
    const response = await request(`/user/${OWNER}/library`, { as: OWNER });
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(v.parse(LibrarySummarySchema, await response.json())).toEqual({
      counts: {
        all: 8,
        favourites: 2,
        finished: 2,
        stopped: 1,
        'up-to-date': 0,
        watching: 2,
        watchlist: 3,
      },
    });

    const visitor = await request(`/user/${OWNER}/library`, { as: VISITOR });
    expect(((await visitor.json()) as { counts: object }).counts).toEqual({
      all: 8,
      favourites: 2,
      finished: 2,
      stopped: 1,
      'up-to-date': 0,
      watching: 2,
      watchlist: 3,
    });
  });

  it('is signed-in only and 404s unknown or deleted profiles', async () => {
    setup();
    seedUser({ deletionRequestedAt: 1, id: '01JUSERDDDDDDDDDDDDDDDDDDD' });
    expect((await request(`/user/${OWNER}/library`)).status).toBe(401);
    expect(
      (await request('/user/01JUSERZZZZZZZZZZZZZZZZZZZ/library', { as: OWNER }))
        .status,
    ).toBe(404);
    expect(
      (await request('/user/01JUSERDDDDDDDDDDDDDDDDDDD/library', { as: OWNER }))
        .status,
    ).toBe(404);
  });

  it('reads two Queries of the owner partition and writes nothing', async () => {
    setup();
    const { report } = await measureReads(() =>
      request(`/user/${OWNER}/library`, { as: OWNER }),
    );
    expect(report.commands.QueryCommand).toBe(2);
    // the only write is the auth middleware's activity stamp on Users
    expect(writesTo(['Lists', 'Watched', 'Follow', 'Cache'])).toEqual([]);
  });
});

describe('GET /user/:id/library/:shelf', () => {
  it('shelves: stopped shows leave Watching, sit on Stopped and All, once', async () => {
    setup();
    expect(ids(await page('watching'))).toEqual([3, 1]);
    const stopped = await page('stopped');
    expect(ids(stopped)).toEqual([4]);
    // stopped when it was (no place: nothing regular of it is watched)
    expect(stopped.items[0]).toMatchObject({ addedAt: 650, stoppedAt: null });
    const all = await page('all');
    expect(ids(all)).toEqual([3, 4, 1, 2, 5, 6, 7, 8]);
    expect(all.total).toBe(8);
    // RESUMING_SOON is no shelf and the parked copy is never read
    expect(new Set(ids(all)).size).toBe(all.items.length);
    const severance = all.items.find((entry) => entry.id === 4)!;
    expect(severance.on).toEqual({
      favourite: false,
      finished: false,
      snoozed: false,
      stopped: true,
      upToDate: false,
      watching: false,
      watchlist: false,
    });
  });

  it('a stopped show in no list (taken out of In progress by hand) still sits on Stopped and All, named from its stored facts', async () => {
    setup();
    // facts stored by an earlier read: the shelf asks TMDB nothing for them
    fakeShow({
      id: 9,
      name: 'Peaky Blinders',
      seasons: [{ airDate: '2013-09-12', episodes: 6 }],
    });
    await getSeriesFacts([9]);
    resetRequests();
    db.seed('Lists', [unlistedStop(OWNER, 9)]);

    const counts = await request(`/user/${OWNER}/library`, { as: OWNER });
    expect(
      v.parse(LibrarySummarySchema, await counts.json()).counts,
    ).toMatchObject({ all: 9, stopped: 2, watching: 2 });

    const stopped = await page('stopped');
    expect(ids(stopped)).toEqual([4, 9]);
    expect(stopped.items[1]).toMatchObject({
      addedAt: 400,
      id: 9,
      on: {
        favourite: false,
        finished: false,
        stopped: true,
        watching: false,
        watchlist: false,
      },
      posterImage: expect.stringContaining('/poster-9.jpg'),
      slug: 'peaky-blinders',
      stoppedAt: { at: 400, code: 'S05E06' },
      title: 'Peaky Blinders',
    });
    // sorted, found and lettered by its name, not as a show without one
    expect(ids(await page('stopped?sort=az'))).toEqual([9, 4]);
    expect((await page('stopped?sort=az')).letters).toEqual(['p', 's']);
    expect(ids(await page('all?q=peaky'))).toEqual([9]);
    expect(ids(await page('all'))).toContain(9);
    expect(ids(await page('watching'))).toEqual([3, 1]);
    expect(ids(await page('stopped', VISITOR))).toEqual([4, 9]);
    expect(
      requestedUrls().filter((url) => url.pathname.endsWith('/tv/9')),
    ).toEqual([]);
  });

  it('a new watch ends a stop in no list: it leaves Stopped for In progress; Watching again leaves it in no list', async () => {
    setup();
    fakeShow({
      id: 9,
      name: 'Peaky Blinders',
      seasons: [{ airDate: '2013-09-12', episodes: 6 }],
    });
    fakeShow({
      id: 10,
      name: 'Slow Horses',
      seasons: [{ airDate: '2022-04-01', episodes: 6 }],
    });
    await getSeriesFacts([9, 10]);
    db.seed('Lists', [unlistedStop(OWNER, 9), unlistedStop(OWNER, 10)]);
    expect(ids(await page('stopped'))).toEqual([4, 9, 10]);

    expect(
      (await markEpisode({ episode: 2, show: 9, userId: OWNER })).status,
    ).toBe(201);
    expect(
      (
        await request('/me/series/10/prefs', {
          as: OWNER,
          body: { paused: 'keep' },
          method: 'PATCH',
        })
      ).status,
    ).toBe(200);

    expect(ids(await page('stopped'))).toEqual([4]);
    // the mark places it as any first watch does
    expect(ids(await page('watching'))).toEqual([9, 3, 1]);
    // nothing to place it by: it stays where the hand removal left it
    expect(ids(await page('all'))).not.toContain(10);
  });

  it('says "Seen, no date" for a finished show marked without dates', async () => {
    setup();
    // Andor (2): every episode "I don't remember"; 11.22.63 (5): dated
    db.seed(
      'Watched',
      episodes(1, 1, 3).map(([season, episode]) => ({
        dateUnknown: true,
        episodeNumber: episode,
        gsi1pk: `USER#${OWNER}#SERIES#2`,
        gsi1sk: `S0${season}#E0${episode}`,
        pk: `USER#${OWNER}`,
        seasonNumber: season,
        seriesId: 2,
        sk: `SERIES#2#S0${season}#E0${episode}`,
        userId: OWNER,
        watchedAt: 1,
      })),
    );
    seedWatched(OWNER, 5, episodes(1, 1, 8));
    const finished = await page('finished');
    expect(finished.items.map((entry) => [entry.id, entry.undated])).toEqual([
      [2, true],
      [5, false],
    ]);
    // shelves that draw no finished date leave it out
    expect((await page('watchlist')).items[0]?.undated).toBeUndefined();
  });

  it('reads by @username as by id (the web reads beside the profile)', async () => {
    setup();
    const byName = await request(
      `/user/@user-${OWNER.slice(-4).toLowerCase()}/library/watching`,
      {
        as: OWNER,
      },
    );
    expect(byName.status).toBe(200);
    const page = v.parse(LibraryPageSchema, await byName.json());
    expect(ids(page)).toEqual([3, 1]);
    expect(
      (await request('/user/@nobody-here/library/watching', { as: OWNER }))
        .status,
    ).toBe(404);
  });

  it('a visitor sees Stopped as the owner does', async () => {
    setup();
    expect(ids(await page('stopped', VISITOR))).toEqual([4]);
    const all = await page('all', VISITOR);
    const severance = all.items.find((entry) => entry.id === 4)!;
    expect(severance.on.stopped).toBe(true);
    expect(ids(await page('watching', VISITOR))).toEqual([3, 1]);
    // the old Hidden shelf is gone
    expect((await shelf('hidden', VISITOR)).status).toBe(404);
  });

  it('sorts each shelf (ties by id)', async () => {
    setup();
    expect(ids(await page('all?sort=az'))).toEqual([5, 2, 1, 7, 8, 6, 4, 3]);
    expect(ids(await page('watchlist'))).toEqual([6, 7, 8]);
    expect(ids(await page('watchlist?sort=oldest'))).toEqual([8, 6, 7]);
    expect(ids(await page('finished'))).toEqual([2, 5]);
    expect(ids(await page('favourites'))).toEqual([1, 2]);
    expect(ids(await page('stopped?sort=az'))).toEqual([4]);
  });

  it('finds by title prefix, with or without the article', async () => {
    setup();
    expect(ids(await page('all?q=white'))).toEqual([3]);
    expect(ids(await page('all?q=%20The%20Wh%20'))).toEqual([3]);
    expect(ids(await page('all?q=lotus'))).toEqual([]);
    expect(ids(await page('all?q=eli'))).toEqual([8]);
  });

  it('jumps to a letter and lists the letters', async () => {
    setup();
    const result = await page('all?sort=az&from=m&limit=2');
    expect(ids(result)).toEqual([6, 4]);
    expect(result.before).toBe(5);
    expect(result.letters).toEqual(['#', 'a', 'b', 'e', 'm', 's', 'w']);
    const above = await page(
      `all?sort=az&limit=24&before=${result.prevCursor}`,
    );
    expect(ids(above)).toEqual([5, 2, 1, 7, 8]);
    expect(above.prevCursor).toBeNull();
    expect((await page('all?sort=az&from=%23')).before).toBe(0);
  });

  it.each([
    ['all?with=new', 'with on your own profile'],
    ['finished?sort=left', 'a sort the shelf has not'],
    ['all?from=a', 'from without az'],
    ['all?cursor=junk', 'a garbage cursor'],
    ['all?cursor=a&before=b', 'cursor with before'],
    ['all?limit=25', 'limit above 24'],
    ['all?limit=0', 'limit 0'],
    ['all?limit=abc', 'limit not a number'],
    ['all?from=ab&sort=az', 'from not one letter'],
    [`all?q=${'x'.repeat(101)}`, 'q over 100'],
    [`all?cursor=${'x'.repeat(513)}`, 'a cursor over 512'],
    ['finished?filter=snoozed', 'a filter off Watching'],
    ['watching?filter=hidden', 'a filter Watching has not'],
    ['watching?sort=binge', 'a filter’s sort without it'],
    ['watching?filter=snoozed&sort=last', 'a shelf sort under a filter'],
  ])('400 for %s (%s)', async (path) => {
    setup();
    expect((await shelf(path)).status).toBe(400);
  });

  it('rejects a cursor from another sort and 404s an unknown shelf', async () => {
    setup();
    const az = await page('all?sort=az&limit=1');
    expect((await shelf(`all?cursor=${az.nextCursor}`)).status).toBe(400);
    expect((await shelf('stats')).status).toBe(404);
    expect((await request(`/user/${OWNER}/library/all`)).status).toBe(401);
  });

  it('computes the visitor filters for the token user, as the match counts shared', async () => {
    setup();
    db.seed('Lists', [
      item(VISITOR, 'WATCHED', 2, 1),
      item(VISITOR, 'IN_PROGRESS', 3, 1),
      item(VISITOR, 'FAVORITES', 1, 1),
      item(VISITOR, 'WATCHLIST', 6, 1),
    ]);
    const all = await page('all', VISITOR);
    const taste = computeTaste(
      {
        favorites: [1],
        inProgress: [3],
        stopped: [],
        watched: [2],
        watchlist: [6],
      },
      {
        favorites: [1, 2],
        inProgress: [1, 3, 4],
        stopped: [4],
        watched: [2, 5],
        watchlist: [6, 7, 8],
      },
    );
    expect(all.filters).toEqual({ new: 4, shared: taste.sharedCount });
    expect(ids(await page('all?with=shared', VISITOR))).toEqual([3, 1, 2]);
    expect(ids(await page('all?with=new', VISITOR))).toEqual([4, 5, 7, 8]);
    expect((await page('all')).filters).toBeNull();
  });

  it('reads facts only for the page and progress without specials', async () => {
    setup();
    fakeShow({
      extra: {
        episode_run_time: [30],
        next_episode_to_air: tmdbEpisode(2, 4, '2026-11-17'),
      },
      id: 3,
      seasons: [
        { airDate: '2025-01-01', episodes: 4 },
        { airDate: '2026-10-20', aired: 3, episodes: 8 },
      ],
      specials: { airDate: '2024-12-01', episodes: 2 },
      status: 'Returning Series',
    });
    fakeShow({ id: 1, seasons: [{ airDate: '2020-01-01', episodes: 5 }] });
    seedWatched(OWNER, 3, [[0, 1], [0, 2], ...episodes(1, 1, 4), [2, 1]]);

    const { report, result } = await measureReads(() =>
      page('watching?limit=1'),
    );
    const factKeys = db.calls
      .filter((command) => command instanceof BatchGetItemCommand)
      .flatMap((command) =>
        Object.values(
          (command as BatchGetItemCommand).input.RequestItems ?? {},
        ).flatMap((request) => request.Keys ?? []),
      )
      .map((key) => key.pk?.S);
    expect(factKeys.some((key) => key?.endsWith(':1'))).toBe(false);
    expect(report.commands.QueryCommand).toBe(3);

    expect(result.items).toHaveLength(1);
    expect(result.items[0]).toMatchObject({
      facts: {
        hasAired: true,
        seasonCount: 2,
        status: 'Returning Series',
      },
      id: 3,
      progress: {
        aired: 7,
        airing: true,
        lastSeason: 2,
        lastWatched: 'S02E01',
        next: 'S02E02',
        total: 12,
        toWatch: 2,
        watched: 5,
      },
    });
  });

  it('counts no placeholder season: Dept. Q is 1 season of 9 episodes', async () => {
    setup();
    fakeShow({
      id: 3,
      seasons: [
        { airDate: '2025-05-29', episodes: 9 },
        // renewed, one undated TBA episode
        { airDate: '', aired: 0, episodes: 1 },
      ],
      status: 'Returning Series',
    });
    seedWatched(OWNER, 3, episodes(1, 1, 8));

    const result = await page('watching?limit=1');
    expect(result.items[0]).toMatchObject({
      facts: { renewedSeason: 2, seasonCount: 1 },
      id: 3,
      progress: { aired: 9, next: 'S01E09', total: 9, toWatch: 1 },
    });
  });

  it('counts no season still to start: a dated S2 premiere leaves 1 season of 9 episodes', async () => {
    setup();
    fakeShow({
      extra: { next_episode_to_air: tmdbEpisode(2, 1, '2027-01-06') },
      id: 3,
      seasons: [
        { airDate: '2025-05-29', episodes: 9 },
        { airDate: '2027-01-06', aired: 0, episodes: 10 },
      ],
      status: 'Returning Series',
    });
    seedWatched(OWNER, 3, episodes(1, 1, 8));

    const result = await page('watching?limit=1');
    expect(result.items[0]).toMatchObject({
      facts: { renewedSeason: 2, seasonCount: 1 },
      id: 3,
      progress: { aired: 9, next: 'S01E09', total: 9, toWatch: 1 },
    });
  });

  it('counts the new season from its premiere day, before the cached facts catch up', async () => {
    vi.setSystemTime(new Date('2027-01-05T12:00:00Z'));
    setup();
    fakeShow({
      extra: {
        last_episode_to_air: tmdbEpisode(1, 9, '2025-07-24'),
        next_episode_to_air: tmdbEpisode(2, 1, '2027-01-06'),
      },
      id: 3,
      seasons: [
        { airDate: '2025-05-29', episodes: 9 },
        { airDate: '2027-01-06', aired: 0, episodes: 10 },
      ],
      status: 'Returning Series',
    });
    seedWatched(OWNER, 3, episodes(1, 1, 8));
    const before = await page('watching?limit=1');
    expect(before.items[0]?.progress).toMatchObject({ aired: 9, total: 9 });

    vi.setSystemTime(new Date('2027-01-06T12:00:00Z'));
    const after = await page('watching?limit=1');
    expect(after.items[0]?.progress).toMatchObject({ aired: 10, total: 19 });
  });

  it('says Waiting with the binge day for a show waiting for the full season', async () => {
    setup();
    // 3: S2 weekly from Oct 20, three out; all eight out Dec 8 (E08, the finale)
    fakeShow({
      extra: {
        last_episode_to_air: tmdbEpisode(2, 3, '2026-11-03'),
        next_episode_to_air: tmdbEpisode(2, 4, '2026-11-17'),
      },
      id: 3,
      seasons: [
        { airDate: '2025-01-01', episodes: 4, finale: true },
        { airDate: '2026-10-20', episodes: 8, finale: true },
      ],
      status: 'Returning Series',
    });
    seedWatched(OWNER, 3, episodes(1, 1, 4));
    db.seed('Lists', [
      {
        pk: `USER#${OWNER}`,
        seriesId: 3,
        sk: 'PREF#SERIES#3',
        waitAt: 1,
        waitSeason: 2,
        waitUntil: '2026-12-08',
      },
    ]);

    const result = await page('watching?limit=1');
    expect(result.items[0]).toMatchObject({
      id: 3,
      progress: { toWatch: 3, waiting: { date: '2026-12-08' } },
    });
  });

  it('says Last watched from the newest dated watch, with its own episode', async () => {
    setup();
    fakeShow({
      id: 3,
      seasons: [
        { airDate: '2025-01-01', episodes: 4 },
        { airDate: '2025-06-01', episodes: 4 },
      ],
      specials: { airDate: '2024-12-01', episodes: 2 },
      status: 'Ended',
    });
    // S2 E1 on the 1st, a rewatch of S1 E2 on the 5th, a special on the 10th
    seedWatched(
      OWNER,
      3,
      [...episodes(1, 1, 4), [2, 1]],
      '2026-11-01T20:00:00Z',
    );
    seedWatched(OWNER, 3, [[1, 2]], '2026-11-05T20:00:00Z');
    seedWatched(OWNER, 3, [[0, 1]], '2026-11-10T20:00:00Z');

    const result = await page('watching?limit=1');
    expect(result.items[0]).toMatchObject({
      id: 3,
      progress: { lastSeason: 1, lastWatched: 'S01E02' },
    });
  });

  it('counts progress by the real episode numbers where TMDB numbers on across seasons', async () => {
    setup();
    // Naruto Shippuden: S1 = E1…E32, S2 = E33…E53
    fakeShow({
      extra: { next_episode_to_air: tmdbEpisode(2, 36, '2026-11-17') },
      id: 3,
      numberedOn: true,
      seasons: [
        { airDate: '2025-01-01', episodes: 32 },
        { airDate: '2026-10-20', aired: 3, episodes: 21 },
      ],
      status: 'Returning Series',
    });
    seedWatched(OWNER, 3, [...episodes(1, 1, 32), [2, 33]]);

    const result = await page('watching?limit=1');
    expect(result.items[0]).toMatchObject({
      id: 3,
      progress: {
        aired: 35,
        airing: true,
        lastWatched: 'S02E33',
        next: 'S02E34',
        total: 53,
        toWatch: 2,
        watched: 33,
      },
    });
  });

  it('is not airing before a season’s first episode where TMDB numbers on across seasons', async () => {
    setup();
    fakeShow({
      extra: { next_episode_to_air: tmdbEpisode(2, 33, '2026-11-17') },
      id: 3,
      numberedOn: true,
      seasons: [
        { airDate: '2025-01-01', episodes: 32 },
        { airDate: '2026-11-17', aired: 0, episodes: 21 },
      ],
      status: 'Returning Series',
    });
    seedWatched(OWNER, 3, episodes(1, 1, 30));

    const result = await page('watching?limit=1');
    expect(result.items[0]?.progress).toMatchObject({
      aired: 32,
      airing: false,
      next: 'S01E31',
    });
  });

  it('reads the summaries for progress and "Seen, no date" once, beside the facts', async () => {
    setup();
    // The Bear (1) is watching and a favourite, Andor (2) finished and one
    fakeShow({ id: 1, seasons: [{ airDate: '2020-01-01', episodes: 5 }] });
    fakeShow({ id: 2, seasons: [{ airDate: '2020-01-01', episodes: 3 }] });
    seedWatched(OWNER, 1, episodes(1, 1, 2));
    seedWatched(OWNER, 2, episodes(1, 1, 3));

    const watchlist = await measureRounds(() => page('watchlist'));
    db.calls.length = 0;
    const favourites = await measureRounds(() => page('favourites'));
    const summaryReads = db.calls.filter(
      (command) =>
        command instanceof BatchGetItemCommand &&
        JSON.stringify(command.input).includes('AGG#'),
    );
    expect(summaryReads).toHaveLength(1);
    // The summaries (one batch, then each show without one) take two
    // rounds; the facts read runs beside them, not before
    expect(favourites.rounds).toBeLessThanOrEqual(watchlist.rounds + 1);

    expect(
      favourites.result.items.map((entry) => [
        entry.id,
        entry.progress?.watched ?? null,
        entry.undated,
      ]),
    ).toEqual([
      [1, 2, false],
      [2, null, false],
    ]);
  });

  it('sorts Most left by the watched fraction', async () => {
    setup();
    fakeShow({ id: 1, seasons: [{ airDate: '2020-01-01', episodes: 10 }] });
    fakeShow({ id: 3, seasons: [{ airDate: '2020-01-01', episodes: 10 }] });
    seedWatched(OWNER, 1, episodes(1, 1, 8));
    seedWatched(OWNER, 3, episodes(1, 1, 2));
    const result = await page('watching?sort=left');
    expect(ids(result)).toEqual([3, 1]);
    expect(result.items.map((entry) => entry.progress?.watched)).toEqual([
      2, 8,
    ]);
  });
});

describe('Watching’s filters: Waiting to binge and Snoozed', () => {
  const NOW = Date.parse('2026-11-12T12:00:00Z');
  /**
   * 3 The White Lotus waits to binge S2 (all eight out Dec 8); 1 The Bear
   * waited for S1, all out long ago (no longer waiting), and is snoozed
   */
  const filtered = () => {
    setup();
    fakeShow({
      extra: {
        last_episode_to_air: tmdbEpisode(2, 3, '2026-11-03'),
        next_episode_to_air: tmdbEpisode(2, 4, '2026-11-17'),
      },
      id: 3,
      seasons: [
        { airDate: '2025-01-01', episodes: 4, finale: true },
        { airDate: '2026-10-20', episodes: 8, finale: true },
      ],
      status: 'Returning Series',
    });
    fakeShow({
      id: 1,
      seasons: [{ airDate: '2020-01-01', episodes: 5, finale: true }],
      status: 'Returning Series',
    });
    seedWatched(OWNER, 3, episodes(1, 1, 4));
    seedWatched(OWNER, 1, episodes(1, 1, 2));
    db.seed('Lists', [
      {
        pk: `USER#${OWNER}`,
        seriesId: 3,
        sk: 'PREF#SERIES#3',
        waitAt: 1,
        waitSeason: 2,
        waitUntil: '2026-12-08',
      },
      {
        paused: 'snooze',
        pausedAt: NOW - 5,
        pk: `USER#${OWNER}`,
        seriesId: 1,
        sk: 'PREF#SERIES#1',
        snoozedUntil: NOW + 1000,
        waitAt: 1,
        waitSeason: 1,
        waitUntil: '2020-01-29',
      },
    ]);
  };

  it('counts all of Watching, the waits that hold and the snoozes, for visitors too', async () => {
    filtered();
    const counts = { all: 2, snoozed: 1, waiting: 1 };
    expect((await page('watching?q=zzz')).watchingFilters).toEqual(counts);
    expect((await page('watching', VISITOR)).watchingFilters).toEqual(counts);
    expect((await page('finished')).watchingFilters).toBeUndefined();
  });

  it('Waiting to binge holds the series whose wait holds, dated by its binge day', async () => {
    filtered();
    const result = await page('watching?filter=waiting');
    expect(ids(result)).toEqual([3]);
    expect(result.total).toBe(1);
    expect(result.items[0]?.progress?.waiting).toEqual({
      count: 8,
      date: '2026-12-08',
    });
  });

  it('Snoozed holds the snoozed series, saying when each is back', async () => {
    filtered();
    const result = await page('watching?filter=snoozed', VISITOR);
    expect(ids(result)).toEqual([1]);
    expect(result.items[0]).toMatchObject({ snoozedUntil: NOW + 1000 });
  });
});

describe('Up to date, and snoozed series on Watching', () => {
  const NOW = Date.parse('2026-11-12T12:00:00Z');
  /** 10 Pluribus (up to date, S2 dated), 11 Slow Horses (up to date, no facts read yet), 12 Shrinking (snoozed), 13 Hacks (snoozed, run out) */
  const shelves = () => {
    setup();
    fakeShow({
      extra: { next_episode_to_air: tmdbEpisode(2, 1, '2027-01-07') },
      id: 10,
      seasons: [
        { airDate: '2025-11-07', episodes: 9 },
        { airDate: '2027-01-07', aired: 0, episodes: 9 },
      ],
      status: 'Returning Series',
    });
    fakeShow({
      id: 11,
      seasons: [{ airDate: '2025-09-24', episodes: 6 }],
      status: 'Returning Series',
    });
    db.seed('Lists', [
      item(OWNER, 'UP_TO_DATE', 10, 800, 'Pluribus'),
      item(OWNER, 'RESUMING_SOON', 10, 800, 'Pluribus'),
      item(OWNER, 'UP_TO_DATE', 11, 750, 'Slow Horses'),
      item(OWNER, 'IN_PROGRESS', 12, 450, 'Shrinking'),
      item(OWNER, 'IN_PROGRESS', 13, 400, 'Hacks'),
      {
        paused: 'snooze',
        pausedAt: NOW - 5,
        pk: `USER#${OWNER}`,
        seriesId: 12,
        sk: 'PREF#SERIES#12',
        snoozedUntil: NOW + 1000,
      },
      {
        paused: 'snooze',
        pausedAt: NOW - 100,
        pk: `USER#${OWNER}`,
        seriesId: 13,
        sk: 'PREF#SERIES#13',
        snoozedUntil: NOW,
      },
    ]);
  };

  it('counts Up to date; a snoozed series stays on Watching', async () => {
    shelves();
    const response = await request(`/user/${OWNER}/library`, { as: VISITOR });
    expect(
      v.parse(LibrarySummarySchema, await response.json()).counts,
    ).toMatchObject({
      all: 12,
      finished: 2,
      'up-to-date': 2,
      watching: 4,
    });
  });

  it('Up to date: most recently caught up first, each with when it is back', async () => {
    shelves();
    const result = await page('up-to-date');
    expect(ids(result)).toEqual([10, 11]);
    expect(result.items[0]).toMatchObject({
      addedAt: 800,
      finishedAt: null,
      on: { finished: false, upToDate: true },
      returns: { date: '2027-01-07', season: 2 },
    });
    // renewed with no date: season 2 and when it is probably back
    expect(result.items[1]?.returns).toMatchObject({ season: 2 });
    expect(result.items[1]?.returns).not.toHaveProperty('date');
  });

  it('a snoozed series on Watching says when it is back, for visitors too', async () => {
    shelves();
    const result = await page('watching', VISITOR);
    expect(ids(result)).toEqual(expect.arrayContaining([12, 13]));
    expect(result.items.find((entry) => entry.id === 12)).toMatchObject({
      on: { snoozed: true, watching: true },
      snoozedUntil: NOW + 1000,
    });
    // run out: no longer snoozed
    const hacks = result.items.find((entry) => entry.id === 13);
    expect(hacks?.on.snoozed).toBe(false);
    expect(hacks).not.toHaveProperty('snoozedUntil');
  });
});

describe('a series taken out of In progress by hand', () => {
  // Hijack: hidden from In progress long ago, S2 out since. Snooze, Back to
  // watching (or Watching again) and Wait for the full season each say it
  // is being watched, so each lands it on a shelf, never on none
  const unlisted = () => {
    setup();
    fakeShow({
      id: 14,
      seasons: [
        { airDate: '2023-06-28', episodes: 7 },
        { airDate: '2026-01-14', episodes: 8 },
      ],
      status: 'Returning Series',
    });
    seedWatched(OWNER, 14, episodes(1, 1, 7));
  };
  const answer = async (body: Readonly<Record<string, unknown>>) => {
    const response = await request('/me/series/14/prefs', {
      as: OWNER,
      body,
      method: 'PATCH',
    });
    expect(response.status).toBe(200);
  };

  it('a snooze places it by its watches, so Watching holds it', async () => {
    unlisted();
    await answer({ paused: 'snooze' });
    expect(ids(await page('watching'))).toContain(14);
  });

  it('Back to watching (or Watching again) puts it on Watching', async () => {
    unlisted();
    await answer({ paused: null });
    expect(ids(await page('watching'))).toContain(14);
  });

  it('Wait for the full season places it too', async () => {
    unlisted();
    await answer({ waitSeason: 2 });
    expect(ids(await page('all'))).toContain(14);
    expect(ids(await page('watching'))).toContain(14);
  });
});

describe('a stop counts wherever Stopped counts, whatever lists hold the show', () => {
  it('Your circle and its snapshot (the library) stop what the taste match (the prefs) stops', async () => {
    setup();
    db.seed('Lists', [unlistedStop(OWNER, 9)]);
    const fromLibrary = toLibraryIds((await readLibrary(OWNER)).entries);
    expect(fromLibrary.stopped).toEqual([4, 9]);
    expect(fromLibrary.stopped).toEqual((await getTasteIds(OWNER)).stopped);
  });
});

// 314 shows through the in-memory DynamoDB double: the checks count reads
// and items, never time
describe('the heavy library', () => {
  const SHOWS = 314;

  const heavy = () => {
    seedUser({ id: OWNER });
    const items = Array.from({ length: SHOWS }, (_, index) => {
      const id = index + 1;
      const title = `Show ${String(id).padStart(3, '0')} with a long enough title`;
      if (index < 60) {
        return item(OWNER, 'IN_PROGRESS', id, 10_000 + index, title);
      }
      if (index < 270) {
        return item(OWNER, 'WATCHED', id, 5_000 + index, title);
      }
      return item(OWNER, 'WATCHLIST', id, 1_000 + (index % 7), title);
    });
    const favourites = items
      .slice(0, 98)
      .map((entry) => item(OWNER, 'FAVORITES', entry.id, 2_000, entry.title));
    db.seed('Lists', [
      ...items,
      ...favourites,
      ...Array.from({ length: 12 }, (_, index) =>
        unplacedStop(OWNER, index * 5 + 1, 9),
      ),
      ...Array.from({ length: 150 }, (_, index) => ({
        pk: `USER#${OWNER}`,
        seriesId: index + 100,
        sk: `PREF#SERIES#${index + 100}`,
        skipped: new Set(['S01E01', 'S01E02']),
        updatedAt: 1,
      })),
    ]);
    for (let id = 1; id <= 60; id++) {
      fakeShow({ id, seasons: [{ airDate: '2020-01-01', episodes: 60 }] });
      seedWatched(OWNER, id, episodes(1, 1, 40));
    }
    for (let id = 61; id <= 120; id++) {
      fakeShow({ id, seasons: [{ airDate: '2020-01-01', episodes: 30 }] });
    }
  };

  it('walks a shelf with an insert between pages: no repeats, nothing skipped', async () => {
    heavy();
    const seen: number[] = [];
    let cursor: string | null = null;
    let inserted = 9000;
    do {
      const result: LibraryPage = await page(
        `all?sort=az${cursor ? `&cursor=${cursor}` : ''}`,
      );
      seen.push(...ids(result));
      cursor = result.nextCursor;
      // someone adds a show at the top while the owner scrolls
      db.seed('Lists', [
        item(OWNER, 'WATCHLIST', inserted, 1, `Aaa ${inserted++}`),
      ]);
    } while (cursor);
    const original = seen.filter((id) => id <= SHOWS);
    expect(original).toHaveLength(SHOWS);
    expect(new Set(seen).size).toBe(seen.length);
  });

  it('pages back to the start with before', async () => {
    heavy();
    const first = await page('all?sort=az');
    const second = await page(`all?sort=az&cursor=${first.nextCursor}`);
    const third = await page(`all?sort=az&cursor=${second.nextCursor}`);
    expect(third.before).toBe(48);
    const back = await page(`all?sort=az&before=${third.prevCursor}`);
    expect(ids(back)).toEqual(ids(second));
    expect(back.before).toBe(24);
    const top = await page(`all?sort=az&before=${back.prevCursor}`);
    expect(ids(top)).toEqual(ids(first));
    expect(top.prevCursor).toBeNull();
    expect(top.before).toBe(0);
  });

  it('bounds the reads of a page view (measured)', async () => {
    heavy();
    const summary = await measureReads(() =>
      request(`/user/${OWNER}/library`, { as: OWNER }),
    );
    const watching = await measureReads(() => page('watching'));
    const next = await measureReads(() =>
      page(`watching?cursor=${watching.result.nextCursor}`),
    );
    const finished = await measureReads(() => page('finished'));
    seedUser({ id: VISITOR });
    db.seed('Lists', [item(VISITOR, 'WATCHED', 61, 1)]);
    const visitor = await measureReads(() =>
      page('favourites?with=new', VISITOR),
    );
    const left = await measureReads(() => page('watching?sort=left'));

    const reads = {
      finished: finished.report,
      left: left.report,
      next: next.report,
      summary: summary.report,
      visitor: visitor.report,
      watching: watching.report,
    };
    console.info(
      'library reads per view',
      JSON.stringify(
        Object.fromEntries(
          Object.entries(reads).map(([name, report]) => [
            name,
            { commands: report.commands, rru: report.rru },
          ]),
        ),
      ),
    );

    // summary: user + token user + two partition Queries
    expect(summary.report.commands.QueryCommand).toBe(2);
    expect(summary.report.rru.Lists).toBeLessThanOrEqual(20);
    // a Watching page: 2 partition Queries + 24 Watched queries, one facts batch
    expect(watching.report.commands.QueryCommand).toBeLessThanOrEqual(2 + 24);
    // facts, the stored runtimes of the shows whose facts are fetched, and
    // the per-show summaries (not built here: each show is read)
    expect(watching.report.commands.BatchGetItemCommand).toBeLessThanOrEqual(3);
    expect(watching.report.totalRru).toBeLessThanOrEqual(80);
    expect(next.report.commands.QueryCommand).toBeLessThanOrEqual(2 + 24);
    // Finished draws no progress; one small Watched query per show for "Seen, no date"
    expect(finished.report.commands.QueryCommand).toBeLessThanOrEqual(2 + 24);
    expect(finished.report.totalRru).toBeLessThanOrEqual(80);
    // a visitor adds two small Queries of their own partition: the list
    // keys and the prefs rows (their stops, for You both)
    expect(visitor.report.commands.QueryCommand).toBeLessThanOrEqual(4 + 24);
    // Most left reads every watching show's progress (48 here)
    expect(left.report.commands.QueryCommand).toBeLessThanOrEqual(2 + 48);
    expect(left.report.totalRru).toBeLessThanOrEqual(120);
  });
});
