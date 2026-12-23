import { MIN_POSTERS } from '@tvseri.es/constants';
import {
  type BecauseYouWatched,
  BINGE_WALL_KEYS,
  type BingeWall,
  type LibraryIds,
  type MoreGenre,
  type NewRelease,
  type Premiere,
  type StillsPick,
  type TvSeries,
  type WhatsOnChannel,
} from '@tvseri.es/schemas';
import fc from 'fast-check';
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

const RUNS = { numRuns: 120, seed: 20261130 } as const;

// A generated day: every shared read and a viewer's reads, over a small id
// space so the same show turns up in several rows

const ID_MAX = 30;
const anId = fc.integer({ max: ID_MAX, min: 1 });
const uniqueIds = (maxLength: number) => fc.uniqueArray(anId, { maxLength });

const show = (id: number) =>
  ({
    backdropImage: 'b',
    id,
    posterImage: 'p',
    title: `Show ${id}`,
  }) as TvSeries;

const UNAVAILABLE: Unavailable = { unavailable: true };
const read = <T>(answer: fc.Arbitrary<T>) =>
  fc.oneof(
    { arbitrary: answer, weight: 9 },
    { arbitrary: fc.constant(UNAVAILABLE), weight: 1 },
  );

const showsArb = (maxLength: number) =>
  uniqueIds(maxLength).map((ids) => ids.map(show));

const releaseOf = (id: number, rank: number): NewRelease => ({
  date: '2026-11-10',
  kind: 'new-series',
  rank,
  seasonNumber: 1,
  series: show(id),
});

const premiereOf = (id: number, isBig: boolean): Premiere => ({
  date: '2026-11-20',
  daysAway: 8,
  isBig,
  kind: 'season-premiere',
  release: 'weekly',
  seasonNumber: 2,
  series: show(id),
});

const premieresArb = fc
  .uniqueArray(fc.tuple(anId, fc.boolean()), {
    maxLength: 10,
    selector: ([id]) => id,
  })
  .map((list) => list.map(([id, isBig]) => premiereOf(id, isBig)));

const stillsPick = (id: number): StillsPick => ({
  season: {
    airDate: '2020-01-01',
    numberOfEpisodes: 8,
    posterImage: 'p',
    seasonNumber: 1,
  },
  series: show(id),
  stills: [],
});
/** A Countdown that is due: big, with a backdrop, not yet aired (as loaders.ts hands them on) */
const countdownArb = fc.oneof(
  { arbitrary: fc.constant([]), weight: 2 },
  {
    arbitrary: uniqueIds(3).map((ids) => ids.map((id) => premiereOf(id, true))),
    weight: 1,
  },
);

const channelOf = (
  id: number,
  series: number,
  others?: ReadonlyArray<number>,
): WhatsOnChannel => ({
  network: { id, logo: '', logoKind: 'icon', name: 'N', wordmark: '' },
  series: show(series),
  ...(others && { others: others.map(show) }),
});

const wallsArb: fc.Arbitrary<ReadonlyArray<BingeWall>> = fc
  .tuple(uniqueIds(9), uniqueIds(9), uniqueIds(9), uniqueIds(9))
  .map((lists) =>
    lists.map((ids, index) => testWall(BINGE_WALL_KEYS[index]!, ids)),
  );
const ownWallsArb: fc.Arbitrary<ReadonlyArray<BingeWall>> = fc
  .tuple(
    fc.constantFrom(...BINGE_WALL_KEYS),
    uniqueIds(4),
    fc.constantFrom(...BINGE_WALL_KEYS),
    uniqueIds(4),
  )
  .map(([one, watching, other, saved]) => [
    testWall(one, watching, 'watching'),
    testWall(other, saved, 'watchlist'),
  ]);

type Day = Readonly<{
  bingeWall: ReadonlyArray<BingeWall> | Unavailable;
  spotlight: ReadonlyArray<TvSeries> | Unavailable;
  topPicks: ReadonlyArray<TvSeries> | Unavailable;
  pick: ReadonlyArray<TvSeries> | Unavailable;
  countdown: ReadonlyArray<Premiere> | Unavailable;
  stills: ReadonlyArray<StillsPick> | Unavailable;
  newThisWeek: ReadonlyArray<NewRelease> | Unavailable;
  premieres: ReadonlyArray<Premiere> | Unavailable;
  whatsOn: ReadonlyArray<WhatsOnChannel> | Unavailable;
}>;

const dayArb: fc.Arbitrary<Day> = fc.record({
  bingeWall: read(wallsArb),
  countdown: read(countdownArb),
  newThisWeek: read(
    uniqueIds(8).map((ids) => ids.map((id, index) => releaseOf(id, index + 1))),
  ),
  pick: read(showsArb(12)),
  premieres: read(premieresArb),
  spotlight: read(showsArb(12)),
  stills: read(uniqueIds(2).map((ids) => ids.map(stillsPick))),
  topPicks: read(showsArb(20)),
  whatsOn: read(uniqueIds(6).map((ids) => ids.map((id) => channelOf(id, id)))),
});

const sharedOf = (day: Day): SharedSources => ({
  bingeWall: Promise.resolve(day.bingeWall),
  countdown: Promise.resolve(day.countdown),
  newThisWeek: Promise.resolve(day.newThisWeek),
  pick: Promise.resolve(day.pick),
  premieres: Promise.resolve(day.premieres),
  spotlight: Promise.resolve(day.spotlight),
  stills: Promise.resolve(day.stills),
  topPicks: Promise.resolve(day.topPicks),
  whatsOn: Promise.resolve(day.whatsOn),
});

/** The API's picks: a source and shows like it, never the source itself (home-16) */
const picksArb: fc.Arbitrary<BecauseYouWatched> = fc.oneof(
  { arbitrary: fc.constant({ items: [], source: null }), weight: 1 },
  {
    arbitrary: fc.tuple(anId, uniqueIds(12)).map(([source, ids]) => ({
      items: ids
        .filter((id) => id !== source)
        .map((id) => ({
          reason: { kind: 'recommendation' as const, label: '' },
          series: show(id),
        })),
      source: {
        from: 'watched' as const,
        id: source,
        title: `Show ${source}`,
      },
    })),
    weight: 4,
  },
);

const moreGenreArb: fc.Arbitrary<MoreGenre> = fc.oneof(
  fc.constant({ genre: null, items: [], share: { matching: 0, sampled: 0 } }),
  uniqueIds(12).map((ids) => ({
    genre: { id: 18, name: 'Drama' },
    items: ids.map(show),
    share: { matching: 2, sampled: 4 },
  })),
);

const libraryArb: fc.Arbitrary<LibraryIds> = fc.record({
  favorites: uniqueIds(4),
  inProgress: uniqueIds(4),
  watched: uniqueIds(6),
  watchlist: uniqueIds(4),
});

type Viewer = Readonly<{
  library: LibraryIds | null;
  continueWatching: ReadonlyArray<number>;
  thisWeek: ReadonlyArray<number>;
  becauseYouWatched: BecauseYouWatched;
  bingeWall: ReadonlyArray<BingeWall>;
  moreGenre: MoreGenre;
}>;

const viewerArb: fc.Arbitrary<Viewer> = fc.record({
  becauseYouWatched: picksArb,
  bingeWall: fc.oneof(fc.constant([]), ownWallsArb),
  continueWatching: uniqueIds(8),
  library: fc.option(libraryArb, { freq: 4, nil: null }),
  moreGenre: moreGenreArb,
  // one show airing on two days is two of its ids
  thisWeek: fc.array(anId, { maxLength: 8 }),
});

const viewerOf = (viewer: Viewer): ViewerSources => ({
  becauseYouWatched: Promise.resolve(viewer.becauseYouWatched),
  bingeWall: Promise.resolve(viewer.bingeWall),
  continueWatching: Promise.resolve(viewer.continueWatching),
  library: Promise.resolve(viewer.library),
  moreGenre: Promise.resolve(viewer.moreGenre),
  thisWeek: Promise.resolve(viewer.thisWeek),
});

const EMPTY_DAY: Day = {
  bingeWall: [],
  countdown: [],
  newThisWeek: [],
  pick: [],
  premieres: [],
  spotlight: [],
  stills: [],
  topPicks: [],
  whatsOn: [],
};

/** Nothing personal: an unreadable library and no rows of their own */
const EMPTY_VIEWER: Viewer = {
  becauseYouWatched: { items: [], source: null },
  bingeWall: [],
  continueWatching: [],
  library: null,
  moreGenre: { genre: null, items: [], share: { matching: 0, sampled: 0 } },
  thisWeek: [],
};

// The planned page, read back row by row in chain order

type Settled<T> = Readonly<{ value: T }> | 'failed';
const settle = <T>(promise: Promise<T>): Promise<Settled<T>> =>
  promise.then(
    (value) => ({ value }),
    () => 'failed' as const,
  );

const listed = <T>(value: ReadonlyArray<T> | Unavailable) =>
  isUnavailable(value) ? [] : value;
const ownIds = (items: ReadonlyArray<Readonly<{ id: number }>>) =>
  items.map((item) => item.id);
const seriesIds = (
  items: ReadonlyArray<Readonly<{ series: Readonly<{ id: number }> }>>,
) => items.map((item) => item.series.id);

const stillsIds = (row: StillsSlotRow | null): number[] =>
  row === null
    ? []
    : row.kind === 'countdown'
      ? seriesIds(row.premieres)
      : [row.pick.series.id];

type Drawn = Readonly<{
  anchors: ReadonlyArray<number>;
  exempt: boolean;
  ids: ReadonlyArray<number>;
  name: string;
}>;

/** Every row the page renders, in the claim chain's order */
async function chainRows(
  rows: HomeRows,
  viewer: Viewer | undefined,
): Promise<ReadonlyArray<Drawn>> {
  const row = (
    name: string,
    ids: ReadonlyArray<number>,
    anchors: ReadonlyArray<number> = [],
  ) => ({
    anchors,
    exempt: false,
    ids,
    name,
  });
  const out: Drawn[] = [row('spotlight', ownIds(listed(await rows.spotlight)))];
  if (viewer) {
    out.push(
      {
        anchors: [],
        exempt: true,
        ids: viewer.continueWatching,
        name: 'continue',
      },
      { anchors: [], exempt: true, ids: viewer.thisWeek, name: 'this week' },
    );
  }
  out.push(
    row('top picks', ownIds(listed(await rows.topPicks))),
    row('pick', ownIds(listed(await rows.pick))),
  );
  const stills = await rows.stills;
  out.push(row('stills', isUnavailable(stills) ? [] : stillsIds(stills)));
  out.push(
    row('new this week', seriesIds(listed(await rows.newThisWeek))),
    row('premieres', seriesIds(listed(await rows.premieres))),
  );
  out.push(row('whats on', seriesIds(listed(await rows.whatsOn))));
  // a season they're in stays on the wall, as in Continue watching: claimed,
  // whatever draws it above
  const picks = listed(await rows.bingeWall).flatMap((wall) => wall.picks);
  const idsWhere = (watching: boolean) =>
    seriesIds(picks.filter(({ own }) => (own === 'watching') === watching));
  out.push(row('binge wall', idsWhere(false), idsWhere(true)));
  const byw = await settle(rows.becauseYouWatched);
  if (byw !== 'failed' && byw.value) {
    out.push(
      row('because you watched', seriesIds(byw.value.items), [
        byw.value.source!.id,
      ]),
    );
  }
  const more = await settle(rows.moreGenre);
  if (more !== 'failed' && more.value) {
    out.push(row('more genre', ownIds(more.value.items)));
  }
  return out;
}

const claimedAbove = (page: ReadonlyArray<Drawn>, index: number) =>
  new Set(page.slice(0, index).flatMap((row) => [...row.ids, ...row.anchors]));

const plan = async (day: Day, viewer?: Viewer) => {
  const rows = planHome(sharedOf(day), viewer && viewerOf(viewer));
  return { page: await chainRows(rows, viewer), rows };
};

/** The rows every visitor gets: the shared reads, the Countdown in the stills' slot */
const SHARED_ROWS = [
  'spotlight',
  'topPicks',
  'pick',
  'stills',
  'newThisWeek',
  'premieres',
  'bingeWall',
  'whatsOn',
] as const satisfies ReadonlyArray<keyof Day & keyof HomeRows>;

const pageArb = fc.tuple(dayArb, fc.option(viewerArb, { nil: undefined }));

describe('planHome (properties)', () => {
  it('no row draws a show a row above it draws or starts from, but the stills when they have no other (home-1)', async () => {
    await fc.assert(
      fc.asyncProperty(pageArb, async ([day, viewer]) => {
        const { page } = await plan(day, viewer);
        page.forEach((row, index) => {
          if (row.exempt) {
            return;
          }
          const above = claimedAbove(page, index);
          if (
            row.name === 'stills' &&
            listed(day.stills).every(({ series }) => above.has(series.id))
          ) {
            return;
          }
          expect({
            meets: row.ids.filter((id) => above.has(id)),
            row: row.name,
          }).toEqual({
            meets: [],
            row: row.name,
          });
        });
      }),
      RUNS,
    );
  });

  it('signed in with nothing personal, every shared row is the signed-out row (home-10)', async () => {
    await fc.assert(
      fc.asyncProperty(
        dayArb,
        picksArb,
        moreGenreArb,
        async (day, byw, more) => {
          const signedOut = planHome(sharedOf(day));
          const signedIn = planHome(
            sharedOf(day),
            viewerOf({
              ...EMPTY_VIEWER,
              becauseYouWatched: byw,
              moreGenre: more,
            }),
          );
          for (const key of SHARED_ROWS) {
            expect({ key, row: await signedIn[key] }).toEqual({
              key,
              row: await signedOut[key],
            });
          }
        },
      ),
      RUNS,
    );
  });

  it('a failed shared read draws its failed state, whoever is looking; the stills’ unless the Countdown does, What to binge’s unless the viewer’s own are enough', async () => {
    await fc.assert(
      fc.asyncProperty(pageArb, async ([day, viewer]) => {
        const { rows } = await plan(day, viewer);
        for (const key of SHARED_ROWS) {
          const row = await rows[key];
          // the Countdown holds the slot only with something left to draw
          const taken =
            !isUnavailable(row) &&
            !!row &&
            'kind' in row &&
            row.kind === 'countdown';
          // the viewer's own may be enough for What to binge
          const theirs = key === 'bingeWall' && !isUnavailable(row) && !!viewer;
          expect({ key, unavailable: isUnavailable(row) }).toEqual({
            key,
            unavailable: !taken && !theirs && isUnavailable(day[key]),
          });
        }
      }),
      RUNS,
    );
  });

  it('the spotlight is the loader’s list, whoever is looking (home-11)', async () => {
    await fc.assert(
      fc.asyncProperty(pageArb, async ([day, viewer]) => {
        const { rows } = await plan(day, viewer);
        const spotlight = await rows.spotlight;
        expect(spotlight).toEqual(
          isUnavailable(day.spotlight)
            ? day.spotlight
            : day.spotlight.slice(0, 10),
        );
      }),
      RUNS,
    );
  });

  it('leaves out per row what the viewer’s library rules out, and nothing else (home-12)', async () => {
    await fc.assert(
      fc.asyncProperty(
        dayArb,
        viewerArb,
        libraryArb,
        async (day, viewer, library) => {
          const { page, rows } = await plan(day, { ...viewer, library });
          const has = (list: ReadonlyArray<number>) => (id: number) =>
            list.includes(id);
          const watchedOrListed = (id: number) =>
            has(library.watched)(id) || has(library.watchlist)(id);
          const startedOrDone = (id: number) =>
            has(library.watched)(id) || has(library.inProgress)(id);
          const named = (name: string) =>
            page.find((row) => row.name === name)?.ids ?? [];

          expect(named('top picks').filter(watchedOrListed)).toEqual([]);
          expect(named('pick').filter(startedOrDone)).toEqual([]);
          const walls = listed(await rows.bingeWall).flatMap(
            (wall) => wall.picks,
          );
          expect(
            seriesIds(walls.filter(({ own }) => own === null)).filter(
              (id) => startedOrDone(id) || has(library.watchlist)(id),
            ),
          ).toEqual([]);
          // New this week and Premieres skip only what a row above draws:
          // their library shows stay (a new season is the news)
          for (const name of ['new this week', 'premieres'] as const) {
            const index = page.findIndex((row) => row.name === name);
            const raw =
              name === 'premieres'
                ? seriesIds(listed(day.premieres))
                : seriesIds(listed(day.newThisWeek));
            const above = claimedAbove(page, index);
            const free = raw.filter((id) => !above.has(id));
            const drawn = page[index]!.ids;
            const limit = name === 'premieres' ? 20 : Infinity;
            const expected =
              free.length >= MIN_POSTERS ? free.slice(0, limit) : [];
            expect(new Set(drawn)).toEqual(new Set(expected));
          }
        },
      ),
      RUNS,
    );
  });

  it('a shared shows row keeps its count from further down its own list, past what is drawn above and what the viewer’s library rules out for it (home-6, home-8 for the rows above What’s on, home-12)', async () => {
    await fc.assert(
      fc.asyncProperty(
        dayArb,
        fc.option(viewerArb, { nil: undefined }),
        async (day, viewer) => {
          const { page } = await plan(day, viewer);
          // signed out or an unreadable library: only the rows above count
          const library = viewer?.library ?? {
            favorites: [],
            inProgress: [],
            watched: [],
            watchlist: [],
          };
          const has = (list: ReadonlyArray<number>) => (id: number) =>
            list.includes(id);
          // Top Picks: not finished, not on the watchlist;
          // Pick one: not started or finished (a watchlist show stays)
          const finishedOrListed = (id: number) =>
            has(library.watched)(id) || has(library.watchlist)(id);
          const startedOrFinished = (id: number) =>
            has(library.watched)(id) || has(library.inProgress)(id);
          const rows = [
            ['top picks', day.topPicks, 20, finishedOrListed],
            ['pick', day.pick, 7, startedOrFinished],
          ] as const;
          for (const [name, raw, limit, rulesOut] of rows) {
            const index = page.findIndex((row) => row.name === name);
            const above = claimedAbove(page, index);
            const free = ownIds(listed(raw)).filter(
              (id) => !above.has(id) && !rulesOut(id),
            );
            expect({ name, row: page[index]!.ids }).toEqual({
              name,
              row: free.slice(0, limit),
            });
          }
        },
      ),
      RUNS,
    );
  });

  it('with nothing above it, each row draws the first of its own list up to its count (home-2, home-6, home-21)', async () => {
    // every row from its own ids, so no claim meets another row's: only
    // each row's count and minimum decide; lengths reach past every count
    const range = (from: number, length: number) =>
      Array.from({ length }, (_, index) => from + index);
    const length = (max: number) => fc.integer({ max, min: 0 });
    const sparse = fc.record({
      byw: length(25),
      more: length(25),
      pick: length(12),
      premieres: length(25),
      spotlight: length(15),
      topPicks: length(25),
      whatsOn: length(6),
    });
    const picksFrom = (source: number, count: number): BecauseYouWatched => ({
      items: range(source + 1, count).map((id) => ({
        reason: { kind: 'recommendation' as const, label: '' },
        series: show(id),
      })),
      source: {
        from: 'watched' as const,
        id: source,
        title: `Show ${source}`,
      },
    });
    await fc.assert(
      fc.asyncProperty(sparse, async (n) => {
        const day: Day = {
          bingeWall: [],
          countdown: [],
          newThisWeek: [],
          pick: range(300, n.pick).map(show),
          premieres: range(500, n.premieres).map((id) => premiereOf(id, false)),
          spotlight: range(100, n.spotlight).map(show),
          stills: [stillsPick(400), stillsPick(401)],
          topPicks: range(200, n.topPicks).map(show),
          whatsOn: range(600, n.whatsOn).map((id) => channelOf(id, id)),
        };
        const rows = planHome(
          sharedOf(day),
          viewerOf({
            ...EMPTY_VIEWER,
            becauseYouWatched: picksFrom(1100, n.byw),
            moreGenre: {
              genre: { id: 18, name: 'Drama' },
              items: range(1300, n.more).map(show),
              share: { matching: 2, sampled: 4 },
            },
          }),
        );
        const head = <T>(list: ReadonlyArray<T>, count: number) =>
          list.slice(0, count);
        expect(ownIds(listed(await rows.spotlight))).toEqual(
          head(range(100, n.spotlight), 10),
        );
        expect(ownIds(listed(await rows.topPicks))).toEqual(
          head(range(200, n.topPicks), 20),
        );
        expect(ownIds(listed(await rows.pick))).toEqual(
          head(range(300, n.pick), 7),
        );
        expect(await rows.stills).toEqual({
          kind: 'stills',
          pick: stillsPick(400),
        });
        expect(seriesIds(listed(await rows.premieres))).toEqual(
          n.premieres >= MIN_POSTERS ? head(range(500, n.premieres), 20) : [],
        );
        const byw = await rows.becauseYouWatched;
        expect(byw && seriesIds(byw.items)).toEqual(
          n.byw > 0 ? head(range(1101, n.byw), 20) : null,
        );
        const more = await rows.moreGenre;
        expect(more && ownIds(more.items)).toEqual(
          n.more > 0 ? head(range(1300, n.more), 20) : null,
        );
        expect(await rows.whatsOn).toEqual(day.whatsOn);
      }),
      RUNS,
    );
  });

  it('What’s on keeps a channel while one of its picks is free: it takes the first no row above and no channel before it shows, and steps aside only when they show every one (home-33)', async () => {
    const whatsOnDay = dayArb.chain((day) =>
      fc
        .array(fc.tuple(anId, fc.array(anId, { maxLength: 3 })), {
          maxLength: 6,
          minLength: 1,
        })
        .map((list) => ({
          ...day,
          whatsOn: list.map(([id, others], index) =>
            channelOf(index + 1, id, others),
          ),
        })),
    );
    await fc.assert(
      fc.asyncProperty(whatsOnDay, async (day) => {
        const { page, rows } = await plan(day);
        const at = page.findIndex((row) => row.name === 'whats on');
        const used = claimedAbove(page, at < 0 ? page.length : at);
        const expected: Array<readonly [number, number]> = [];
        for (const channel of day.whatsOn) {
          const pick = [channel.series, ...(channel.others ?? [])].find(
            (series) => !used.has(series.id),
          );
          if (pick) {
            expected.push([channel.network.id, pick.id]);
            used.add(pick.id);
          }
        }
        const drawn = listed(await rows.whatsOn).map(
          (channel) => [channel.network.id, channel.series.id] as const,
        );
        expect(drawn).toEqual(expected);
      }),
      RUNS,
    );
  });

  it('the stills draw the first season no row above does, else the first; a Countdown that is due holds the slot while it has a premiere left, never more than it had (home-21)', async () => {
    await fc.assert(
      fc.asyncProperty(pageArb, async ([day, viewer]) => {
        const { page, rows } = await plan(day, viewer);
        const above = claimedAbove(
          page,
          page.findIndex((row) => row.name === 'stills'),
        );
        const free = (item: Readonly<{ series: Readonly<{ id: number }> }>) =>
          !above.has(item.series.id);
        const due = listed(day.countdown);
        const big = listed(day.premieres).filter((item) => item.isBig);
        const row = await rows.stills;
        if (due.length > 0 && [...due, ...big].some(free)) {
          const drawn =
            !isUnavailable(row) && row?.kind === 'countdown'
              ? row.premieres
              : [];
          expect(drawn.length).toBeGreaterThan(0);
          expect(drawn.length).toBeLessThanOrEqual(due.length);
          expect(new Set(seriesIds(drawn)).size).toBe(drawn.length);
          expect(drawn.every((item) => item.isBig)).toBe(true);
          return;
        }
        const pick = listed(day.stills).find(free) ?? listed(day.stills)[0];
        expect(row).toEqual(
          isUnavailable(day.stills)
            ? day.stills
            : pick
              ? { kind: 'stills', pick }
              : null,
        );
      }),
      RUNS,
    );
  });

  it('a personal row with nothing of its own is null at once, never waiting for the rows above (home-17)', async () => {
    const never = new Promise<never>(() => {});
    const stuck: SharedSources = {
      bingeWall: never,
      countdown: never,
      newThisWeek: never,
      pick: never,
      premieres: never,
      spotlight: never,
      stills: never,
      topPicks: never,
      whatsOn: never,
    };
    const emptyPicks = fc.oneof(
      fc.constant({ items: [], source: null }),
      picksArb.map((data) => ({ ...data, items: [] })),
    );
    const emptyGenre = fc.oneof(
      fc.constant({
        genre: null,
        items: [],
        share: { matching: 0, sampled: 0 },
      }),
      moreGenreArb.map((data) => ({ ...data, items: [] })),
      moreGenreArb.map((data) => ({ ...data, genre: null })),
    );
    await fc.assert(
      fc.asyncProperty(emptyPicks, emptyGenre, async (byw, more) => {
        const rows = planHome(stuck, {
          ...viewerOf({
            ...EMPTY_VIEWER,
            becauseYouWatched: byw,
            moreGenre: more,
          }),
          library: never,
        });
        await expect(rows.becauseYouWatched).resolves.toBeNull();
        await expect(rows.moreGenre).resolves.toBeNull();
      }),
      { ...RUNS, numRuns: 50 },
    );
  });

  it('a personal row with shows of its own and nothing above it draws (home-17)', async () => {
    const empty = sharedOf(EMPTY_DAY);
    await fc.assert(
      fc.asyncProperty(picksArb, moreGenreArb, async (byw, more) => {
        const rows = planHome(
          empty,
          viewerOf({
            ...EMPTY_VIEWER,
            becauseYouWatched: byw,
            moreGenre: more,
          }),
        );
        const drawsByw = !!byw.source && byw.items.length > 0;
        expect((await rows.becauseYouWatched) !== null).toBe(drawsByw);
        // More genre gives way only to Because you watched
        const left = more.items.filter(
          (item) =>
            !(
              drawsByw &&
              (byw.source?.id === item.id ||
                byw.items.some((pick) => pick.series.id === item.id))
            ),
        );
        expect((await rows.moreGenre) !== null).toBe(
          !!more.genre && left.length > 0,
        );
      }),
      { ...RUNS, numRuns: 80 },
    );
  });
});

describe('planHome (what a claim changes)', () => {
  it('a personal row draws the first of its own list that no shared row and no personal row above it draws (home-8a)', async () => {
    await fc.assert(
      fc.asyncProperty(dayArb, viewerArb, async (day, anyone) => {
        // their own part of What to binge moves only the wall (below)
        const viewer = { ...anyone, bingeWall: [] };
        const { page } = await plan(day, viewer);
        const shared = page.filter(
          ({ name }) => name !== 'because you watched' && name !== 'more genre',
        );
        const taken = claimedAbove(shared, shared.length);
        const next = (ids: ReadonlyArray<number>) =>
          ids.filter((id) => !taken.has(id)).slice(0, 20);
        const drawn = (name: string) =>
          page.find((row) => row.name === name)?.ids ?? [];

        const { items, source } = viewer.becauseYouWatched;
        const byw = source ? next(seriesIds(items)) : [];
        expect(drawn('because you watched')).toEqual(byw);
        if (source && byw.length > 0) {
          for (const id of [source.id, ...byw]) {
            taken.add(id);
          }
        }
        expect(drawn('more genre')).toEqual(
          viewer.moreGenre.genre ? next(ownIds(viewer.moreGenre.items)) : [],
        );
      }),
      RUNS,
    );
  });

  it('the viewer’s own part of What to binge moves nothing but the wall, and brings none of everyone’s up that wasn’t', async () => {
    await fc.assert(
      fc.asyncProperty(dayArb, viewerArb, async (day, viewer) => {
        const wall = 'binge wall';
        const [withTheirs, without] = await Promise.all([
          plan(day, viewer),
          plan(day, { ...viewer, bingeWall: [] }),
        ]);
        const others = (page: ReadonlyArray<Drawn>) =>
          page.filter(({ name }) => name !== wall);
        expect(others(withTheirs.page)).toEqual(others(without.page));
        const theirs = new Set(
          viewer.bingeWall.flatMap(({ picks }) => seriesIds(picks)),
        );
        const drawn = (page: ReadonlyArray<Drawn>) =>
          page.filter(({ name }) => name === wall).flatMap(({ ids }) => ids);
        const everyones = drawn(without.page);
        for (const id of drawn(withTheirs.page)) {
          expect(theirs.has(id) || everyones.includes(id)).toBe(true);
        }
      }),
      RUNS,
    );
  });

  it('the viewer’s own part of What to binge never costs a wall, or a picture on one', async () => {
    const sizes = async (day: Day, viewer: Viewer) => {
      const rows = planHome(sharedOf(day), viewerOf(viewer));
      return new Map(
        listed(await rows.bingeWall).map(({ key, picks }) => [
          key,
          picks.length,
        ]),
      );
    };
    await fc.assert(
      fc.asyncProperty(dayArb, viewerArb, async (day, viewer) => {
        const [withTheirs, without] = await Promise.all([
          sizes(day, viewer),
          sizes(day, { ...viewer, bingeWall: [] }),
        ]);
        for (const [key, pictures] of without) {
          expect(withTheirs.get(key) ?? 0).toBeGreaterThanOrEqual(pictures);
        }
      }),
      RUNS,
    );
  });
});
