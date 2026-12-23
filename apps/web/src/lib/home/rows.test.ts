import type {
  BecauseYouWatched,
  ConnectedPath,
  Feature,
  LibraryIds,
  MoreGenre,
  NewRelease,
  Premiere,
  Toy,
  TvSeries,
} from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import { isUnavailable } from '@/lib/cache/unavailable';

import { testWall } from './bingeWall/testWalls';
import {
  type HomeRows,
  planHome,
  type SharedSources,
  type ViewerSources,
} from './rows';

const show = (id: number) =>
  ({
    backdropImage: 'b',
    id,
    posterImage: 'p',
    title: `Show ${id}`,
  }) as TvSeries;
const shows = (...ids: ReadonlyArray<number>) => ids.map(show);
const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, index) => from + index);

const release = (id: number, rank: number): NewRelease => ({
  date: '2026-11-10',
  kind: 'new-series',
  rank,
  seasonNumber: 1,
  series: show(id),
});

const premiere = (id: number, isBig = false): Premiere => ({
  date: '2026-11-20',
  daysAway: 8,
  isBig,
  kind: 'season-premiere',
  release: 'weekly',
  seasonNumber: 2,
  series: show(id),
});

const versusSide = (id: number) => ({
  episodes: 10,
  id,
  posterImage: 'p',
  seasons: 1,
  slug: `show-${id}`,
  title: `Show ${id}`,
  voteAverage: 8,
  years: '2020',
});

const picks = (source: number, ...ids: ReadonlyArray<number>) =>
  ({
    items: ids.map((id) => ({
      reason: { kind: 'recommendation', label: '' },
      series: show(id),
    })),
    source: { from: 'watched', id: source, series: show(source), title: 'X' },
  }) as BecauseYouWatched;

/**
 * A fixture day with every repeat seen on Home: the spotlight's trending
 * shows again in Top Picks and New this week, the deck's top rated again in
 * the archive, Hidden gems and Versus, Premieres again in the toy.
 */
const DAY = {
  // 1 is the spotlight's, 31 the deck's, 61 and 71 in the rows below
  bingeWall: [
    testWall('tonight', [1, 201, 202, 203]),
    testWall('weekend', [31, 61, 71, 211, 212, 213, 214]),
  ],
  feature: {
    allTime: null,
    alternates: [
      { allTime: null, rank: 2, series: show(51), yearsOld: 20 },
      { allTime: null, rank: 3, series: show(52), yearsOld: 21 },
    ],
    kind: 'archive',
    rank: 1,
    series: show(31),
    yearsOld: 19,
  } as Feature,
  hiddenGems: shows(31, 41, 42, 43),
  newThisWeek: [release(1, 1), release(61, 2), release(62, 3), release(63, 4)],
  pick: shows(...range(30, 40)),
  premieres: [premiere(61), premiere(71), premiere(72), premiere(73)],
  spotlight: shows(...range(1, 10)),
  topPicks: shows(2, 3, ...range(11, 30)),
  toy: {
    kind: 'versus',
    pairs: [
      { left: versusSide(71), right: versusSide(81) },
      { left: versusSide(82), right: versusSide(83) },
    ],
  } as Toy,
};

const sharedSources = (
  day: Partial<Record<keyof SharedSources, unknown>> = {},
): SharedSources =>
  Object.fromEntries(
    Object.entries({ ...DAY, ...day }).map(([key, value]) => [
      key,
      Promise.resolve(value),
    ]),
  ) as unknown as SharedSources;

const NO_LIBRARY: LibraryIds = {
  favorites: [],
  inProgress: [],
  watched: [],
  watchlist: [],
};

const viewerSources = (
  sources: Partial<Record<keyof ViewerSources, unknown>> = {},
): ViewerSources => ({
  becauseYouWatched: Promise.resolve(picks(900)),
  bingeWall: Promise.resolve([]),
  continueWatching: Promise.resolve([]),
  ifYouLiked: null,
  library: Promise.resolve(NO_LIBRARY),
  moreGenre: Promise.resolve({
    genre: null,
    items: [],
    share: { matching: 0, sampled: 0 },
  } satisfies MoreGenre),
  ownPaths: Promise.resolve([]),
  thisWeek: Promise.resolve([]),
  ...(Object.fromEntries(
    Object.entries(sources).map(([key, value]) => [
      key,
      value === null ? null : Promise.resolve(value),
    ]),
  ) as Partial<ViewerSources>),
});

const idsOf = (items: ReadonlyArray<Readonly<{ id: number }>>) =>
  items.map((item) => item.id);
const seriesIds = (items: ReadonlyArray<Readonly<{ series: TvSeries }>>) =>
  items.map((item) => item.series.id);
const listed = <T>(
  value: ReadonlyArray<T> | Readonly<{ unavailable: true }>,
) => (isUnavailable(value) ? [] : value);

const featureIds = (feature: Feature | null): number[] => {
  switch (feature?.kind) {
    case 'archive':
    case 'stills':
      return [feature.series.id];
    case 'countdown':
      return seriesIds(feature.premieres);
    case 'binge':
      return seriesIds(feature.shows);
    case 'did-you-know':
      return seriesIds(feature.facts);
    default:
      return [];
  }
};

const toyIds = (toy: Toy): number[] => {
  switch (toy.kind) {
    case 'versus':
      return toy.pairs.flatMap((pair) => [pair.left.id, pair.right.id]);
    case 'whats-on':
      return seriesIds(toy.channels);
    case 'where-set':
      return seriesIds(toy.places);
    case 'connected-by':
      return toy.paths.flatMap((path) =>
        path.nodes.flatMap((node, index) =>
          node.type === 'show' && index > 0 ? [node.series.id] : [],
        ),
      );
  }
};

const wallsOf = async (rows: HomeRows) =>
  Object.fromEntries(
    listed(await rows.bingeWall).map(({ key, picks }) => [
      key,
      picks.map(({ own, series }) => (own ? [series.id, own] : series.id)),
    ]),
  );

/** Every show the page draws, top to bottom (Continue watching is exempt) */
async function pageShows(rows: HomeRows): Promise<number[]> {
  const feature = await rows.feature;
  const toy = await rows.toy;
  const byw = await rows.becauseYouWatched;
  const more = await rows.moreGenre;
  return [
    ...idsOf(listed(await rows.spotlight)),
    ...idsOf(listed(await rows.topPicks)),
    ...idsOf(listed(await rows.pick)),
    ...listed(await rows.bingeWall).flatMap(({ picks }) =>
      picks.map(({ series }) => series.id),
    ),
    ...seriesIds(byw?.items ?? []),
    ...idsOf(listed(await rows.hiddenGems)),
    ...(isUnavailable(feature) ? [] : featureIds(feature)),
    ...seriesIds(listed(await rows.newThisWeek)),
    ...seriesIds(listed(await rows.premieres)),
    ...(isUnavailable(toy) || !toy
      ? []
      : toy.kind === 'toy'
        ? toyIds(toy.toy)
        : seriesIds(toy.data.items)),
    ...idsOf(more?.items ?? []),
  ];
}

const node = (id: number) => ({ series: show(id), type: 'show' as const });
const person = {
  person: { characters: [], id: 1, image: '', name: 'P', slug: 'p' },
  type: 'person' as const,
};
/** start, the show on the way, end */
const path = (...ids: [number, number, number]): ConnectedPath => ({
  nodes: [node(ids[0]), person, node(ids[1]), person, node(ids[2])],
  steps: 2,
});

const repeats = (ids: ReadonlyArray<number>) =>
  ids.filter((id, index) => ids.indexOf(id) !== index);

describe('planHome, signed out (the shared rows)', () => {
  it('draws no show twice on the page', async () => {
    const rows = planHome(sharedSources());
    expect(repeats(await pageShows(rows))).toEqual([]);
  });

  it('each row keeps its count by drawing further down its own list', async () => {
    const rows = planHome(sharedSources());
    const topPicks = listed(await rows.topPicks);
    expect(topPicks).toHaveLength(20);
    expect(idsOf(topPicks).slice(0, 3)).toEqual([11, 12, 13]);
    // the deck's seven come after what Top Picks draws (11-30)
    expect(idsOf(listed(await rows.pick))).toEqual(range(31, 37));
  });

  it('a one-show feature drawn above takes the next of its picks', async () => {
    const rows = planHome(sharedSources());
    const feature = await rows.feature;
    expect(!isUnavailable(feature) && featureIds(feature)).toEqual([51]);
  });

  it('a toy candidate with a show drawn above is left out (a Versus pair)', async () => {
    const rows = planHome(sharedSources());
    const toy = await rows.toy;
    expect(
      !isUnavailable(toy) && toy?.kind === 'toy' && toyIds(toy.toy),
    ).toEqual([82, 83]);
  });

  it('a row under its minimum steps aside and leaves its shows to the rows below', async () => {
    const rows = planHome(
      sharedSources({ newThisWeek: [release(1, 1), release(71, 2)] }),
    );
    expect(listed(await rows.newThisWeek)).toEqual([]);
    expect(seriesIds(listed(await rows.premieres))).toEqual([61, 71, 72, 73]);
  });

  it('the Countdown stands in the next big premiere for one drawn above', async () => {
    const countdown: Feature = {
      kind: 'countdown',
      premieres: [premiere(5, true), premiere(91, true)],
    };
    const rows = planHome(
      sharedSources({
        feature: countdown,
        premieres: [premiere(5, true), premiere(91, true), premiere(92, true)],
      }),
    );
    const feature = await rows.feature;
    expect(!isUnavailable(feature) && featureIds(feature)).toEqual([91, 92]);
  });

  it('an unavailable row draws its failed state and claims nothing', async () => {
    const rows = planHome(sharedSources({ topPicks: { unavailable: true } }));
    expect(await rows.topPicks).toEqual({ unavailable: true });
    expect(idsOf(listed(await rows.pick))).toEqual(range(30, 36));
  });

  it('Connected by keeps its start (the familiar show it starts from) and leaves out a path through a show above', async () => {
    const rows = planHome(
      sharedSources({
        toy: {
          kind: 'connected-by',
          paths: [path(1, 41, 95), path(1, 96, 97), path(1, 98, 99)],
        },
      }),
    );
    const toy = await rows.toy;
    expect(
      !isUnavailable(toy) && toy?.kind === 'toy' && toyIds(toy.toy),
    ).toEqual([96, 97, 98, 99]);
  });
});

describe('What to binge', () => {
  it('gives way to every shared row, above it and below it, with spares for its walls', async () => {
    const rows = planHome(sharedSources());
    expect(await wallsOf(rows)).toEqual({
      tonight: [201, 202, 203],
      weekend: [211, 212, 213, 214],
    });
  });

  it('puts the viewer’s own first: a season they’re in stays, even one Continue watching draws', async () => {
    const rows = planHome(
      sharedSources(),
      viewerSources({
        bingeWall: [
          testWall('tonight', [301], 'watching'),
          // Hidden gems leaves a saved series out, so the wall may have it
          testWall('weekend', [41], 'watchlist'),
        ],
        continueWatching: [301],
        library: { ...NO_LIBRARY, inProgress: [301], watchlist: [41, 212] },
      }),
    );
    expect(await wallsOf(rows)).toEqual({
      tonight: [[301, 'watching'], 201, 202],
      weekend: [[41, 'watchlist'], 211, [212, 'watchlist'], 213],
    });
    expect(idsOf(listed(await rows.hiddenGems))).not.toContain(41);
  });

  it('never offers a series they started, finished or stopped', async () => {
    const rows = planHome(
      sharedSources(),
      viewerSources({
        library: {
          ...NO_LIBRARY,
          inProgress: [211],
          stopped: [213],
          watched: [212],
        },
      }),
    );
    // one left for the weekend, so one wall: nothing to draw
    expect(await wallsOf(rows)).toEqual({});
  });

  it('is claimed: the viewer’s own rows below repeat none of it', async () => {
    const rows = planHome(
      sharedSources(),
      viewerSources({
        becauseYouWatched: picks(900, 201, 401),
        ifYouLiked: picks(901, 202, 402),
        moreGenre: {
          genre: { id: 18, name: 'Drama' },
          items: shows(211, 403),
          share: { matching: 1, sampled: 2 },
        },
      }),
    );
    expect(seriesIds((await rows.becauseYouWatched)?.items ?? [])).toEqual([
      401,
    ]);
    expect(idsOf((await rows.moreGenre)?.items ?? [])).toEqual([403]);
    expect(repeats(await pageShows(rows))).toEqual([]);
  });

  it('is everyone’s when the viewer’s own read fails, and failed only when nothing is left of it', async () => {
    const failed = Promise.reject(new Error('down'));
    const everyones = planHome(sharedSources(), {
      ...viewerSources(),
      bingeWall: failed,
    });
    expect(await wallsOf(everyones)).toEqual(
      await wallsOf(planHome(sharedSources())),
    );
    const unavailable = { bingeWall: { unavailable: true } };
    expect(await planHome(sharedSources(unavailable)).bingeWall).toEqual({
      unavailable: true,
    });
    const theirs = [
      testWall('tonight', [301, 302, 303], 'watching'),
      testWall('month', [311, 312, 313], 'watchlist'),
    ];
    expect(
      Object.keys(
        await wallsOf(
          planHome(
            sharedSources(unavailable),
            viewerSources({ bingeWall: theirs }),
          ),
        ),
      ),
    ).toEqual(['tonight', 'month']);
  });
});

describe('planHome, signed in', () => {
  it('draws no show twice, the viewer’s own rows in their places', async () => {
    const rows = planHome(
      sharedSources(),
      viewerSources({
        becauseYouWatched: picks(900, 3, 36, 41, 101),
        continueWatching: [12, 61],
        ifYouLiked: picks(901, 72, 81, 102),
        moreGenre: {
          genre: { id: 1, name: 'Drama' },
          items: shows(101, 102, 103),
          share: { matching: 3, sampled: 6 },
        },
      }),
    );
    const page = await pageShows(rows);
    expect(repeats(page)).toEqual([]);
    // Continue watching's shows are drawn nowhere below it
    expect(page).not.toContain(12);
    expect(page).not.toContain(61);
    // the viewer's own rows give way to every shared row, above or below
    // them: Because you watched leaves out Top Picks', the deck's and
    // Hidden gems' shows
    expect(seriesIds((await rows.becauseYouWatched)?.items ?? [])).toEqual([
      101,
    ]);
    expect(idsOf(listed(await rows.hiddenGems))).toEqual([41, 42, 43]);
    const toy = await rows.toy;
    expect(!isUnavailable(toy) && toy?.kind).toBe('if-you-liked');
    expect(idsOf((await rows.moreGenre)?.items ?? [])).toEqual([103]);
  });

  it('This week for you keeps the viewer’s airings (the spotlight’s too), and no row below repeats them', async () => {
    const rows = planHome(
      sharedSources(),
      viewerSources({ thisWeek: [1, 71, 13] }),
    );
    const page = await pageShows(rows);
    // the spotlight's first show airs this week: both draw it, as Continue watching would
    expect(page).toContain(1);
    expect(page).not.toContain(71);
    expect(page).not.toContain(13);
    // Premieres keeps 72 and 73: under its three it steps aside
    expect(listed(await rows.premieres)).toEqual([]);
  });

  it('leaves out of the shared rows what the viewer finished or has on their watchlist, drawing the next ones', async () => {
    const rows = planHome(
      sharedSources(),
      viewerSources({
        library: { ...NO_LIBRARY, watched: [11, 31], watchlist: [12] },
      }),
    );
    const topPicks = idsOf(listed(await rows.topPicks));
    // down to the end of its own list (a shorter row: it holds 22)
    expect(topPicks).toEqual(range(13, 30));
    expect(idsOf(listed(await rows.pick))).toEqual([
      32, 33, 34, 35, 36, 37, 38,
    ]);
  });

  it('keeps a show in progress or a favourite in the shared rows, but never deals one started', async () => {
    const rows = planHome(
      sharedSources(),
      viewerSources({
        library: { ...NO_LIBRARY, favorites: [41], inProgress: [11, 31] },
      }),
    );
    expect(idsOf(listed(await rows.topPicks))[0]).toBe(11);
    expect(idsOf(listed(await rows.hiddenGems))).toContain(41);
    expect(idsOf(listed(await rows.pick))).not.toContain(31);
  });

  it('Pick one deals a show on the watchlist that is not started, never one finished', () =>
    expect(
      planHome(
        sharedSources(),
        viewerSources({
          library: { ...NO_LIBRARY, watched: [32], watchlist: [31] },
        }),
      ).pick.then((pick) => idsOf(listed(pick))),
    ).resolves.toEqual([31, 33, 34, 35, 36, 37, 38]));

  it('the Binge calculator leaves out what the viewer finished or has on their watchlist, keeps one in progress', async () => {
    const binge = (id: number) => ({
      episodeRuntime: 50,
      numberOfEpisodes: 8,
      seasons: [8],
      series: show(id),
      totalMinutes: 400,
    });
    const rows = planHome(
      sharedSources({
        feature: {
          episodeRuntime: 50,
          kind: 'binge',
          numberOfEpisodes: 8,
          series: show(91),
          shows: [binge(91), binge(92), binge(93), binge(94)],
          totalMinutes: 400,
        },
      }),
      viewerSources({
        library: {
          ...NO_LIBRARY,
          inProgress: [93],
          watched: [91],
          watchlist: [92],
        },
      }),
    );
    const feature = await rows.feature;
    expect(!isUnavailable(feature) && featureIds(feature)).toEqual([93, 94]);
  });

  it('keeps the viewer’s own shows in New this week and Premieres: a new season is the news', async () => {
    const rows = planHome(
      sharedSources(),
      viewerSources({
        library: { ...NO_LIBRARY, watched: [61], watchlist: [71] },
      }),
    );
    expect(seriesIds(listed(await rows.newThisWeek))).toContain(61);
    expect(seriesIds(listed(await rows.premieres))).toContain(71);
  });

  it('a personal read that fails claims nothing: the rows below draw as if it were not there', async () => {
    const failed = Promise.reject(new Error('because-you-watched 500'));
    const rows = planHome(sharedSources(), {
      ...viewerSources(),
      becauseYouWatched: failed,
      moreGenre: Promise.resolve({
        genre: { id: 1, name: 'Drama' },
        items: shows(101, 102),
        share: { matching: 2, sampled: 4 },
      }),
    });
    await expect(rows.becauseYouWatched).rejects.toThrow();
    expect(idsOf((await rows.moreGenre)?.items ?? [])).toEqual([101, 102]);
  });

  it('the shared rows wait for the library and Continue watching only, never for the viewer’s own rows', async () => {
    const never = new Promise<never>(() => {});
    const rows = planHome(sharedSources(), {
      ...viewerSources(),
      becauseYouWatched: never,
      bingeWall: never,
      ifYouLiked: never,
      moreGenre: never,
    });
    expect(listed(await rows.topPicks)).toHaveLength(20);
    expect(listed(await rows.hiddenGems)).toHaveLength(3);
    expect(listed(await rows.premieres)).toHaveLength(3);
  });

  it('an unreadable library leaves nothing out', async () => {
    const rows = planHome(sharedSources(), viewerSources({ library: null }));
    expect(idsOf(listed(await rows.topPicks))[0]).toBe(11);
  });

  it('a library read that failed deals the day’s seven and the day’s Connected by paths, never a failed slot', async () => {
    const rows = planHome(
      sharedSources({
        toy: { kind: 'connected-by', paths: [path(1, 95, 96)] },
      }),
      { ...viewerSources(), library: Promise.resolve(null) },
    );
    expect(idsOf(listed(await rows.pick))).toEqual(range(31, 37));
    const toy = await rows.toy;
    expect(
      !isUnavailable(toy) && toy?.kind === 'toy' && toyIds(toy.toy),
    ).toEqual([95, 96]);
  });

  it('Pick one deals the one show left new to the viewer, and nothing once they have seen every one', async () => {
    const pick = (watched: ReadonlyArray<number>) =>
      planHome(
        sharedSources(),
        viewerSources({ library: { ...NO_LIBRARY, watched } }),
      ).pick.then((row) => idsOf(listed(row)));

    await expect(
      pick(range(30, 40).filter((id) => id !== 35)),
    ).resolves.toEqual([35]);
    await expect(pick(range(30, 40))).resolves.toEqual([]);
  });

  it('a row waits only for the reads above it: Top Picks draws while More genre is on its way', async () => {
    const rows = planHome(sharedSources(), {
      ...viewerSources(),
      moreGenre: new Promise<never>(() => {}),
    });
    expect(listed(await rows.topPicks)).toHaveLength(20);
  });

  it('Connected by starts from the viewer’s own show, leaving out a path whose end is in their lists (never for the show on the way)', async () => {
    const rows = planHome(
      sharedSources({
        toy: { kind: 'connected-by', paths: [path(1, 95, 96)] },
      }),
      viewerSources({
        library: { ...NO_LIBRARY, watched: [500, 501], watchlist: [502] },
        ownPaths: [
          path(500, 501, 502),
          path(500, 501, 503),
          path(500, 504, 505),
          path(500, 506, 507),
          path(500, 508, 509),
        ],
      }),
    );
    const toy = await rows.toy;
    expect(
      !isUnavailable(toy) && toy?.kind === 'toy' && toyIds(toy.toy),
    ).toEqual([501, 503, 504, 505, 506, 507]);
  });

  it('Connected by falls back to the day’s start when the viewer’s own has no path left', async () => {
    const rows = planHome(
      sharedSources({
        toy: { kind: 'connected-by', paths: [path(1, 95, 96)] },
      }),
      viewerSources({
        library: { ...NO_LIBRARY, watched: [500, 502] },
        ownPaths: [path(500, 501, 502)],
      }),
    );
    const toy = await rows.toy;
    expect(
      !isUnavailable(toy) && toy?.kind === 'toy' && toyIds(toy.toy),
    ).toEqual([95, 96]);
  });

  it('a personal row with nothing of its own answers at once, without waiting for the rows above', async () => {
    const rows = planHome(sharedSources(), {
      ...viewerSources(),
      becauseYouWatched: Promise.resolve({ items: [], source: null }),
      library: new Promise<never>(() => {}),
    });
    await expect(rows.becauseYouWatched).resolves.toBeNull();
    await expect(rows.moreGenre).resolves.toBeNull();
  });

  it('Versus deals only pairs new to the viewer', async () => {
    const rows = planHome(
      sharedSources(),
      viewerSources({ library: { ...NO_LIBRARY, favorites: [83] } }),
    );
    expect(await rows.toy).toEqual(null);
  });
});
