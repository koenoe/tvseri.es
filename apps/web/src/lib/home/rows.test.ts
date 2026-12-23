import type {
  BecauseYouWatched,
  BingeWall,
  LibraryIds,
  MoreGenre,
  NewRelease,
  Premiere,
  StillsPick,
  TvSeries,
  WhatsOnChannel,
} from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import { isUnavailable, type Unavailable } from '@/lib/cache/unavailable';

import { testWall } from './bingeWall/testWalls';
import {
  type HomeRows,
  planHome,
  type SharedSources,
  type StillsSlotRow,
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

const season = (id: number) =>
  ({ series: show(id), stills: [] }) as unknown as StillsPick;

const channel = (id: number) =>
  ({ network: { id }, series: show(id) }) as unknown as WhatsOnChannel;

const picks = (source: number, ...ids: ReadonlyArray<number>) =>
  ({
    items: ids.map((id) => ({
      reason: { kind: 'recommendation', label: '' },
      series: show(id),
    })),
    source: { from: 'watched', id: source, title: 'X' },
  }) as BecauseYouWatched;

/**
 * A fixture day with every repeat seen on Home: the spotlight's trending
 * shows again in Top Picks and New this week, the deck's top rated again in
 * the stills, Premieres again on What's on.
 */
const DAY = {
  // 1 is the spotlight's, 31 the deck's, 61 and 71 in the rows below
  bingeWall: [
    testWall('tonight', [1, 201, 202, 203]),
    testWall('weekend', [31, 61, 71, 211, 212, 213, 214]),
  ],
  countdown: [],
  newThisWeek: [release(1, 1), release(61, 2), release(62, 3), release(63, 4)],
  pick: shows(...range(30, 40)),
  premieres: [premiere(61), premiere(71), premiere(72), premiere(73)],
  spotlight: shows(...range(1, 10)),
  stills: [season(31), season(51)],
  topPicks: shows(2, 3, ...range(11, 30)),
  whatsOn: [channel(71), channel(81), channel(82)],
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
  library: Promise.resolve(NO_LIBRARY),
  moreGenre: Promise.resolve({
    genre: null,
    items: [],
    share: { matching: 0, sampled: 0 },
  } satisfies MoreGenre),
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

const stillsIds = (row: StillsSlotRow | null | Unavailable): number[] =>
  !row || isUnavailable(row)
    ? []
    : row.kind === 'countdown'
      ? seriesIds(row.premieres)
      : [row.pick.series.id];

const wallsOf = async (rows: HomeRows) =>
  Object.fromEntries(
    listed(await rows.bingeWall).map(({ key, picks }) => [
      key,
      picks.map(({ own, series }) => (own ? [series.id, own] : series.id)),
    ]),
  );

/** Every show the page draws, top to bottom (Continue watching is exempt) */
async function pageShows(rows: HomeRows): Promise<number[]> {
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
    ...stillsIds(await rows.stills),
    ...seriesIds(listed(await rows.newThisWeek)),
    ...seriesIds(listed(await rows.premieres)),
    ...seriesIds(listed(await rows.whatsOn)),
    ...idsOf(more?.items ?? []),
  ];
}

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

  it('a season whose series is drawn above gives the slot to the spare', async () => {
    const rows = planHome(sharedSources());
    expect(stillsIds(await rows.stills)).toEqual([51]);
  });

  it('the stills stay when their only season’s series is drawn above', async () => {
    const rows = planHome(sharedSources({ stills: [season(31)] }));
    expect(stillsIds(await rows.stills)).toEqual([31]);
  });

  it('a channel whose show is drawn above is off the remote', async () => {
    const rows = planHome(sharedSources());
    expect(seriesIds(listed(await rows.whatsOn))).toEqual([81, 82]);
  });

  it('a row under its minimum steps aside and leaves its shows to the rows below', async () => {
    const rows = planHome(
      sharedSources({ newThisWeek: [release(1, 1), release(71, 2)] }),
    );
    expect(listed(await rows.newThisWeek)).toEqual([]);
    expect(seriesIds(listed(await rows.premieres))).toEqual([61, 71, 72, 73]);
  });

  it('the Countdown stands in the next big premiere for one drawn above', async () => {
    const rows = planHome(
      sharedSources({
        countdown: [premiere(5, true), premiere(91, true)],
        premieres: [premiere(5, true), premiere(91, true), premiere(92, true)],
      }),
    );
    expect(await rows.stills).toMatchObject({ kind: 'countdown' });
    expect(stillsIds(await rows.stills)).toEqual([91, 92]);
  });

  it('an unavailable row draws its failed state and claims nothing', async () => {
    const rows = planHome(sharedSources({ topPicks: { unavailable: true } }));
    expect(await rows.topPicks).toEqual({ unavailable: true });
    expect(idsOf(listed(await rows.pick))).toEqual(range(30, 36));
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
        becauseYouWatched: picks(900, 3, 36, 101),
        continueWatching: [12, 61],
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
    // them: Because you watched leaves out Top Picks' and
    // the deck's shows
    expect(seriesIds((await rows.becauseYouWatched)?.items ?? [])).toEqual([
      101,
    ]);
    expect(idsOf((await rows.moreGenre)?.items ?? [])).toEqual([102, 103]);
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
        library: { ...NO_LIBRARY, favorites: [12], inProgress: [11, 31] },
      }),
    );
    expect(idsOf(listed(await rows.topPicks)).slice(0, 2)).toEqual([11, 12]);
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
      moreGenre: never,
    });
    expect(listed(await rows.topPicks)).toHaveLength(20);
    expect(listed(await rows.premieres)).toHaveLength(3);
  });

  it('an unreadable library leaves nothing out', async () => {
    const rows = planHome(sharedSources(), viewerSources({ library: null }));
    expect(idsOf(listed(await rows.topPicks))[0]).toBe(11);
  });

  it('a library read that failed deals the day’s seven, never a failed slot', async () => {
    const rows = planHome(sharedSources(), {
      ...viewerSources(),
      library: Promise.resolve(null),
    });
    expect(idsOf(listed(await rows.pick))).toEqual(range(31, 37));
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

  it('the viewer’s own rows never wait for their part of What to binge, and draw none of its series', async () => {
    let answer = (_: ReadonlyArray<BingeWall>) => {};
    const theirs = new Promise<ReadonlyArray<BingeWall>>((resolve) => {
      answer = resolve;
    });
    const rows = planHome(sharedSources(), {
      ...viewerSources({ becauseYouWatched: picks(900, 201, 211, 214, 215) }),
      bingeWall: theirs,
    });
    const drawn = seriesIds((await rows.becauseYouWatched)?.items ?? []);
    expect(drawn).toEqual([215]);
    // 211 is on the weekend's wall already, and stays there
    answer([
      testWall('tonight', [211], 'watchlist'),
      testWall('weekend', [401], 'watchlist'),
    ]);
    expect(await wallsOf(rows)).toEqual({
      tonight: [201, 202, 203],
      weekend: [[401, 'watchlist'], 211, 212, 213],
    });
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
});
