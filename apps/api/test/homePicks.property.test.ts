import type { BecauseYouWatched, MoreGenre } from '@tvseri.es/schemas';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { db } from './db';
import { failCacheReads } from './failCacheReads';
import { onMatch } from './fakeHttp';
import { request } from './request';
import { seedUser, USER_ID } from './seed';
import { resetTestState } from './state';

/** A request is ~10-30 ms: few runs, each in a fresh world */
const RUNS = { numRuns: 25, seed: 20261130 } as const;

const DATE = '2026-11-12';
const DAY_SECONDS = 86_400;

// ---------------------------------------------------------------------------
// A generated library and TMDB: each show's recommendations, keywords and
// network, and what discover answers for them
// ---------------------------------------------------------------------------

const anId = fc.integer({ max: 30, min: 1 });
const ids = (maxLength: number) => fc.uniqueArray(anId, { maxLength });

type Library = Readonly<{
  FAVORITES: ReadonlyArray<number>;
  IN_PROGRESS: ReadonlyArray<number>;
  WATCHED: ReadonlyArray<number>;
  WATCHLIST: ReadonlyArray<number>;
}>;
const aLibrary: fc.Arbitrary<Library> = fc.record({
  FAVORITES: ids(3),
  IN_PROGRESS: ids(4),
  WATCHED: ids(5),
  // past More genre's sample of eight, which then has to choose
  WATCHLIST: fc.uniqueArray(anId, { maxLength: 14, size: 'max' }),
});

const KNOWN_GENRES = [
  { id: 18, name: 'Drama' },
  { id: 35, name: 'Comedy' },
  { id: 10765, name: 'Sci-Fi & Fantasy' },
];
/** 99999: an id the genre list doesn't know */
const aGenreId = fc.constantFrom(18, 35, 10765, 99999);

type ListItem = Readonly<{
  genre_ids: ReadonlyArray<number>;
  id: number;
  name: string;
  poster_path: string | undefined;
}>;

/** A TMDB list item: some without a name or poster, some genres unknown */
const aListItem: fc.Arbitrary<ListItem> = fc.record({
  genre_ids: fc.uniqueArray(aGenreId, { maxLength: 3 }),
  id: anId,
  name: fc.oneof(
    { arbitrary: anId.map((id) => `Show ${id}`), weight: 5 },
    { arbitrary: fc.constantFrom('', '  '), weight: 1 },
  ),
  poster_path: fc.option(fc.constant('/p.jpg'), { freq: 5, nil: undefined }),
});
// `size: 'max'`: fast-check otherwise stops near ten items, under the
// twelve More genre sends
const aList = fc.array(aListItem, { maxLength: 20, size: 'max' });

/**
 * Words that read badly as a reason ("Rape, like …"), from the fix's
 * examples: the oracle, independent of the code's own pattern
 */
const UNFIT = ['rape', 'Sexual Assault', 'child abuse', 'suicide', 'self-harm'];
const FIT = ['heist', 'dystopia', 'courtroom', 'time travel'];
const aKeyword = fc.record({
  id: fc.integer({ max: 1000, min: 1 }),
  name: fc.constantFrom(...UNFIT, ...FIT),
});

type Show = Readonly<{
  genres: ReadonlyArray<number>;
  keywords: ReadonlyArray<Readonly<{ id: number; name: string }>>;
  network: boolean;
  recommendations: ReadonlyArray<ListItem>;
}>;
const aShow: fc.Arbitrary<Show> = fc.record({
  genres: fc.uniqueArray(fc.constantFrom(18, 35, 10765), { maxLength: 2 }),
  keywords: fc.array(aKeyword, { maxLength: 3 }),
  network: fc.boolean(),
  recommendations: aList,
});

type World = Readonly<{
  byKeyword: ReadonlyArray<ListItem>;
  byNetwork: ReadonlyArray<ListItem>;
  library: Library;
  shows: ReadonlyArray<Show>;
}>;
const aWorld: fc.Arbitrary<World> = fc.record({
  byKeyword: aList,
  byNetwork: aList,
  library: aLibrary,
  shows: fc.array(aShow, { maxLength: 30, minLength: 30 }),
});

const showOf = (world: World, id: number) => world.shows[id - 1]!;

/**
 * A fresh world with this library and TMDB. `genreList` false: TMDB refuses
 * the genre list (a 400, which isn't retried). `shows`: TMDB knows every
 * show, none (404) or refuses them (400).
 */
const setUp = (
  world: World,
  {
    genreList = true,
    shows = 'known',
  }: Readonly<{
    genreList?: boolean;
    shows?: 'known' | 'unknown' | 'fails';
  }> = {},
) => {
  resetTestState();
  seedUser();
  db.seed(
    'Lists',
    Object.entries(world.library).flatMap(([list, listed]) =>
      listed.map((id: number) => ({
        createdAt: 1,
        gsi2pk: `LIST#${USER_ID}#${list}`,
        gsi2sk: 1,
        id,
        pk: `USER#${USER_ID}`,
        sk: `LIST#${list}#ITEM#${id}`,
        title: `Show ${id}`,
      })),
    ),
  );
  const tmdb = (path: string) => (url: URL) =>
    url.host === 'api.themoviedb.org' && url.pathname.startsWith(`/3${path}`);
  onMatch(tmdb('/genre/tv/list'), () =>
    genreList
      ? { body: { genres: KNOWN_GENRES }, status: 200 }
      : { body: {}, status: 400 },
  );
  onMatch(tmdb('/discover/tv'), (url) => ({
    body: {
      results: url.searchParams.has('with_keywords')
        ? world.byKeyword
        : url.searchParams.has('with_networks')
          ? world.byNetwork
          : world.byKeyword,
    },
    status: 200,
  }));
  onMatch(
    (url) =>
      url.host === 'api.themoviedb.org' && /^\/3\/tv\/\d+$/.test(url.pathname),
    (url) => {
      if (shows !== 'known') {
        return { body: {}, status: shows === 'unknown' ? 404 : 400 };
      }
      const id = Number(url.pathname.split('/').at(-1));
      const show = showOf(world, id);
      return {
        body: {
          genres: KNOWN_GENRES.filter((genre) =>
            show.genres.includes(genre.id),
          ),
          id,
          keywords: { results: show.keywords },
          name: `Show ${id}`,
          networks: show.network
            ? [{ id: 2552, logo_path: '/l.png', name: 'Apple TV+' }]
            : [],
          poster_path: '/s.jpg',
          recommendations: { results: show.recommendations },
        },
        status: 200,
      };
    },
  );
};

const get = async <T>(path: string) => {
  const response = await request(path, { as: USER_ID });
  return { body: (await response.json()) as T, status: response.status };
};

const libraryIds = (library: Library) =>
  new Set([
    ...library.FAVORITES,
    ...library.IN_PROGRESS,
    ...library.WATCHED,
    ...library.WATCHLIST,
  ]);

const PICK_ROWS = [
  '/me/home/because-you-watched',
  '/me/home/if-you-liked',
] as const;

// ---------------------------------------------------------------------------

describe('GET /me/home/because-you-watched and /if-you-liked (properties)', () => {
  it('picks shows in none of the viewer’s lists, never the source, no show twice, each one drawable (home-16, home-23)', async () => {
    await fc.assert(
      fc.asyncProperty(aWorld, async (world) => {
        setUp(world);
        const owned = libraryIds(world.library);
        for (const path of PICK_ROWS) {
          const { body, status } = await get<BecauseYouWatched>(
            `${path}?date=${DATE}`,
          );
          expect(status).toBe(200);
          const picked = body.items.map((item) => item.series.id);
          expect(picked.filter((id) => owned.has(id))).toEqual([]);
          expect(picked).not.toContain(body.source?.id);
          expect(new Set(picked).size).toBe(picked.length);
          // every candidate, bounded where they are built: a TMDB page per lane
          expect(picked.length).toBeLessThanOrEqual(60);
          if (!body.source) {
            expect(body.items).toEqual([]);
          }
          for (const { reason, series } of body.items) {
            expect(series.title.trim()).not.toBe('');
            expect(series.posterImage).toBeTruthy();
            for (const genre of series.genres) {
              expect(genre.name).not.toBe('');
            }
            if (reason.kind === 'keyword') {
              expect(UNFIT.map((word) => word.toLowerCase())).not.toContain(
                reason.label.toLowerCase(),
              );
            }
          }
        }
      }),
      RUNS,
    );
  });

  it('is date-pure: the same library on the same day picks the same source and shows (home-22)', async () => {
    await fc.assert(
      fc.asyncProperty(aWorld, async (world) => {
        setUp(world);
        const first = await get<BecauseYouWatched>(
          `/me/home/because-you-watched?date=${DATE}`,
        );
        // another instance: nothing cached, the same reads
        setUp(world);
        const again = await get<BecauseYouWatched>(
          `/me/home/because-you-watched?date=${DATE}`,
        );
        expect(again.body).toEqual(first.body);
        const pool =
          world.library.FAVORITES.length > 0
            ? world.library.FAVORITES
            : world.library.WATCHED;
        if (pool.length === 0) {
          expect(first.body).toEqual({ items: [], source: null });
        } else {
          expect(pool).toContain(first.body.source?.id);
        }
      }),
      RUNS,
    );
  });

  it('a failing Cache table is a miss: the same answer, never a 500 (home-26)', async () => {
    await fc.assert(
      fc.asyncProperty(aWorld, async (world) => {
        setUp(world);
        const expected = await get(`/me/home/because-you-watched?date=${DATE}`);
        setUp(world);
        const spy = failCacheReads();
        try {
          const answer = await get(`/me/home/because-you-watched?date=${DATE}`);
          expect(answer).toEqual(expected);
        } finally {
          spy.mockRestore();
        }
      }),
      { ...RUNS, numRuns: 15 },
    );
  });

  it('candidates built while TMDB’s genre list failed are kept no longer than a day, not the week (home-25)', async () => {
    await fc.assert(
      fc.asyncProperty(
        aWorld.filter(
          (world) =>
            world.library.FAVORITES.length + world.library.WATCHED.length > 0,
        ),
        async (world) => {
          setUp(world, { genreList: false });
          const { body } = await get<BecauseYouWatched>(
            `/me/home/because-you-watched?date=${DATE}`,
          );
          fc.pre(!!body.source);
          // every candidates entry, whatever its key's version
          for (const item of db
            .dump('Cache')
            .filter((each) =>
              String(each.pk).startsWith('CACHE#home:because:'),
            )) {
            expect(
              Number(item.expiresAt) - Math.floor(Date.now() / 1000),
            ).toBeLessThanOrEqual(DAY_SECONDS);
          }
        },
      ),
      { ...RUNS, numRuns: 10 },
    );
  });
});

describe('Because you watched and the web row it feeds (home-18)', () => {
  /**
   * The web row skips what the rows above it draw and "draws further down
   * its own list to keep its count" (ROW_LIMIT 20, `rows.ts`), so the API
   * sends every drawable candidate outside the library, not a cut: of 25
   * recommendations the twenty it reads (a TMDB page) come back, where a
   * cut to 12 left the row one show with 11 of them in Top Picks
   */
  it('sends the web row enough shows to keep its count when TMDB has them', async () => {
    const recommendations = Array.from({ length: 25 }, (_, index) => ({
      genre_ids: [18],
      id: 100 + index,
      name: `Show ${100 + index}`,
      poster_path: '/p.jpg',
    }));
    setUp({
      byKeyword: [],
      byNetwork: [],
      library: { FAVORITES: [1], IN_PROGRESS: [], WATCHED: [], WATCHLIST: [] },
      shows: Array.from({ length: 30 }, () => ({
        genres: [18],
        keywords: [],
        network: false,
        recommendations,
      })),
    });
    const { body } = await get<BecauseYouWatched>(
      `/me/home/because-you-watched?date=${DATE}`,
    );
    expect(body.source?.id).toBe(1);
    expect(body.items.map((item) => item.series.id)).toEqual(
      recommendations.slice(0, 20).map((item) => item.id),
    );
  });
});

describe('the picks’ shared candidates in the Cache table (properties, home-26)', () => {
  const PICKS_KEY = 'CACHE#home:because:';

  it('a show TMDB doesn’t know is never stored', async () => {
    await fc.assert(
      fc.asyncProperty(aWorld, async (world) => {
        setUp(world, { shows: 'unknown' });
        const { body } = await get<BecauseYouWatched>(
          `/me/home/because-you-watched?date=${DATE}`,
        );
        expect(body).toEqual({ items: [], source: null });
        expect(
          db
            .dump('Cache')
            .filter((item) => String(item.pk).startsWith(PICKS_KEY)),
        ).toEqual([]);
      }),
      { ...RUNS, numRuns: 10 },
    );
  });

  it('when TMDB fails, an expired copy still in the table is served', async () => {
    const aStored = fc.record({
      favourite: anId,
      library: aLibrary,
      picked: ids(15),
    });
    await fc.assert(
      fc.asyncProperty(
        aWorld,
        aStored,
        async (world, { favourite, library, picked }) => {
          const only = { ...library, FAVORITES: [favourite] };
          setUp({ ...world, library: only }, { shows: 'fails' });
          const items = picked
            .filter((id) => id !== favourite)
            .map((id) => ({
              reason: { kind: 'recommendation', label: '' },
              series: { genres: [], id, posterImage: 'p', title: `Show ${id}` },
            }));
          db.seed('Cache', [
            {
              createdAt: '2026-11-01T00:00:00.000Z',
              expiresAt: Math.floor(Date.now() / 1000) - 60,
              pk: `${PICKS_KEY}v4:${favourite}`,
              value: JSON.stringify({
                items,
                series: { id: favourite, title: `Show ${favourite}` },
                title: `Show ${favourite}`,
              }),
            },
          ]);
          const { body, status } = await get<BecauseYouWatched>(
            `/me/home/because-you-watched?date=${DATE}`,
          );
          expect(status).toBe(200);
          expect(body.source?.id).toBe(favourite);
          const owned = libraryIds(only);
          expect(body.items.map((item) => item.series.id)).toEqual(
            items.map((item) => item.series.id).filter((id) => !owned.has(id)),
          );
        },
      ),
      { ...RUNS, numRuns: 15 },
    );
  });
});

describe('GET /me/home/more-genre (properties)', () => {
  it('the watchlist’s commonest genre (the lowest id on a tie), its shows minus the library, share within the sample (home-16, home-22)', async () => {
    await fc.assert(
      fc.asyncProperty(aWorld, async (world) => {
        setUp(world);
        const { body, status } = await get<MoreGenre>('/me/home/more-genre');
        expect(status).toBe(200);
        const sample = [...world.library.WATCHLIST]
          .sort((a, b) => a - b)
          .slice(-8);
        const counts = new Map<number, number>();
        for (const id of sample) {
          for (const genre of showOf(world, id).genres) {
            counts.set(genre, (counts.get(genre) ?? 0) + 1);
          }
        }
        if (counts.size === 0) {
          expect(body).toEqual({
            genre: null,
            items: [],
            share: { matching: 0, sampled: 0 },
          });
          return;
        }
        const most = Math.max(...counts.values());
        const top = Math.min(
          ...[...counts].filter(([, n]) => n === most).map(([id]) => id),
        );
        expect(body.genre?.id).toBe(top);
        expect(body.share).toEqual({ matching: most, sampled: sample.length });
        expect(body.share.matching).toBeLessThanOrEqual(body.share.sampled);
        expect(body.share.sampled).toBeLessThanOrEqual(8);
        const owned = libraryIds(world.library);
        expect(body.items.filter((show) => owned.has(show.id))).toEqual([]);
        // every drawable show of the genre outside the library, no cut: the
        // web row (ROW_LIMIT 20) skips what rows above it draw and reads on
        // down this list to keep its count (home-18, as Because you watched)
        const drawable = world.byKeyword
          .filter(
            (show) =>
              !!show.poster_path && !!show.name.trim() && !owned.has(show.id),
          )
          .map((show) => show.id);
        expect(new Set(body.items.map((show) => show.id))).toEqual(
          new Set(drawable),
        );
      }),
      RUNS,
    );
  });

  it('a failing Cache table is a miss: the same answer, never a 500 (home-26)', async () => {
    await fc.assert(
      fc.asyncProperty(aWorld, async (world) => {
        setUp(world);
        const expected = await get('/me/home/more-genre');
        setUp(world);
        const spy = failCacheReads();
        try {
          expect(await get('/me/home/more-genre')).toEqual(expected);
        } finally {
          spy.mockRestore();
        }
      }),
      { ...RUNS, numRuns: 15 },
    );
  });
});
