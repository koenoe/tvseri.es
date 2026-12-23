import { MIN_POSTERS } from '@tvseri.es/constants';
import {
  type BecauseYouWatched,
  BINGE_WALL_KEYS,
  type BingeWall,
  type ConnectedPath,
  type Feature,
  type LibraryIds,
  type MoreGenre,
  type NewRelease,
  type Premiere,
  type Toy,
  type TvSeries,
} from '@tvseri.es/schemas';
import { factDeck } from '@tvseri.es/utils';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { isUnavailable, type Unavailable } from '@/lib/cache/unavailable';

import { testWall } from './bingeWall/testWalls';
import {
  type HomeRows,
  planHome,
  type SharedSources,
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

const archivePick = (id: number) => ({
  allTime: null,
  rank: 1,
  series: show(id),
  yearsOld: 20,
});
const stillsPick = (id: number) => ({
  season: {
    airDate: '2020-01-01',
    numberOfEpisodes: 8,
    posterImage: 'p',
    seasonNumber: 1,
  },
  series: show(id),
  stills: [],
});
const FACT_TYPES = ['hours', 'episodes', 'years'] as const;

const featureArb: fc.Arbitrary<Feature | null> = fc.oneof(
  fc.constant(null),
  fc.tuple(anId, uniqueIds(3)).map(
    ([id, rest]): Feature => ({
      ...archivePick(id),
      alternates: rest.map(archivePick),
      kind: 'archive',
    }),
  ),
  fc.tuple(anId, uniqueIds(3)).map(
    ([id, rest]): Feature => ({
      ...stillsPick(id),
      alternates: rest.map(stillsPick),
      kind: 'stills',
    }),
  ),
  fc
    .uniqueArray(fc.tuple(anId, fc.constantFrom(...FACT_TYPES)), {
      maxLength: 6,
      selector: ([id]) => id,
    })
    .map(
      (facts): Feature => ({
        facts: facts.map(([id, type]) => ({
          series: show(id),
          type,
          value: 1,
        })),
        kind: 'did-you-know',
      }),
    ),
  // the Countdown's own: big, with a backdrop, not yet aired (as home.ts hands them on)
  uniqueIds(3)
    .filter((ids) => ids.length > 0)
    .map(
      (ids): Feature => ({
        kind: 'countdown',
        premieres: ids.map((id) => premiereOf(id, true)),
      }),
    ),
);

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

const PERSON = {
  person: { characters: [], id: 1, image: '', name: 'P', slug: 'p' },
  type: 'person' as const,
};
const node = (id: number) => ({ series: show(id), type: 'show' as const });
const pathOf = (start: number, via: number, end: number): ConnectedPath => ({
  nodes: [node(start), PERSON, node(via), PERSON, node(end)],
  steps: 2,
});
const pathsFrom = (start: fc.Arbitrary<number>, step = anId) =>
  fc
    .tuple(start, fc.array(fc.tuple(step, step), { maxLength: 6 }))
    .map(([from, rest]) => rest.map(([via, end]) => pathOf(from, via, end)));

const toyArb: fc.Arbitrary<Toy | null> = fc.oneof(
  fc.constant(null),
  fc
    .array(
      fc.tuple(anId, anId).filter(([left, right]) => left !== right),
      { maxLength: 5 },
    )
    .map(
      (pairs): Toy => ({
        kind: 'versus',
        pairs: pairs.map(([left, right]) => ({
          left: versusSide(left),
          right: versusSide(right),
        })),
      }),
    ),
  uniqueIds(6).map(
    (ids): Toy => ({
      channels: ids.map((id) => ({
        network: { id, logo: '', logoKind: 'icon', name: 'N', wordmark: '' },
        series: show(id),
      })),
      kind: 'whats-on',
    }),
  ),
  fc.tuple(uniqueIds(5), fc.nat()).map(([ids, pick]): Toy => {
    const places = ids.map((id) => ({
      lat: 0,
      lng: 0,
      name: `Place ${id}`,
      others: [],
      series: show(id),
      slug: `place-${id}`,
    }));
    return {
      featured: places[pick % Math.max(places.length, 1)]?.slug ?? 'nowhere',
      kind: 'where-set',
      places,
    };
  }),
  pathsFrom(anId).map((paths): Toy => ({ kind: 'connected-by', paths })),
);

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
  hiddenGems: ReadonlyArray<TvSeries> | Unavailable;
  feature: Feature | null | Unavailable;
  newThisWeek: ReadonlyArray<NewRelease> | Unavailable;
  premieres: ReadonlyArray<Premiere> | Unavailable;
  toy: Toy | null | Unavailable;
}>;

const dayArb: fc.Arbitrary<Day> = fc.record({
  bingeWall: read(wallsArb),
  feature: read(featureArb),
  hiddenGems: read(showsArb(8)),
  newThisWeek: read(
    uniqueIds(8).map((ids) => ids.map((id, index) => releaseOf(id, index + 1))),
  ),
  pick: read(showsArb(12)),
  premieres: read(premieresArb),
  spotlight: read(showsArb(12)),
  topPicks: read(showsArb(20)),
  toy: read(toyArb),
});

const sharedOf = (day: Day): SharedSources => ({
  bingeWall: Promise.resolve(day.bingeWall),
  feature: Promise.resolve(day.feature),
  hiddenGems: Promise.resolve(day.hiddenGems),
  newThisWeek: Promise.resolve(day.newThisWeek),
  pick: Promise.resolve(day.pick),
  premieres: Promise.resolve(day.premieres),
  spotlight: Promise.resolve(day.spotlight),
  topPicks: Promise.resolve(day.topPicks),
  toy: Promise.resolve(day.toy),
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
        series: show(source),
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
  ifYouLiked: BecauseYouWatched | null;
  moreGenre: MoreGenre;
  ownPaths: ReadonlyArray<ConnectedPath>;
}>;

const viewerArb: fc.Arbitrary<Viewer> = fc.record({
  becauseYouWatched: picksArb,
  bingeWall: fc.oneof(fc.constant([]), ownWallsArb),
  continueWatching: uniqueIds(8),
  ifYouLiked: fc.option(picksArb, { nil: null }),
  library: fc.option(libraryArb, { freq: 4, nil: null }),
  moreGenre: moreGenreArb,
  ownPaths: fc.oneof(fc.constant([]), pathsFrom(fc.constant(ID_MAX + 1))),
  // one show airing on two days is two of its ids
  thisWeek: fc.array(anId, { maxLength: 8 }),
});

const viewerOf = (viewer: Viewer): ViewerSources => ({
  becauseYouWatched: Promise.resolve(viewer.becauseYouWatched),
  bingeWall: Promise.resolve(viewer.bingeWall),
  continueWatching: Promise.resolve(viewer.continueWatching),
  ifYouLiked: viewer.ifYouLiked && Promise.resolve(viewer.ifYouLiked),
  library: Promise.resolve(viewer.library),
  moreGenre: Promise.resolve(viewer.moreGenre),
  ownPaths: Promise.resolve(viewer.ownPaths),
  thisWeek: Promise.resolve(viewer.thisWeek),
});

/** Nothing personal: an unreadable library and no rows of their own */
const EMPTY_VIEWER: Viewer = {
  becauseYouWatched: { items: [], source: null },
  bingeWall: [],
  continueWatching: [],
  ifYouLiked: null,
  library: null,
  moreGenre: { genre: null, items: [], share: { matching: 0, sampled: 0 } },
  ownPaths: [],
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

const showIdsOfPath = (path: ConnectedPath) =>
  path.nodes.flatMap((n) => (n.type === 'show' ? [n.series.id] : []));

const featureIds = (feature: Feature | null): number[] => {
  switch (feature?.kind) {
    case 'archive':
    case 'stills':
      return [feature.series.id];
    case 'countdown':
      return seriesIds(feature.premieres);
    case 'did-you-know':
      return seriesIds(feature.facts);
    default:
      return [];
  }
};

/** What a toy draws, and the show it starts from (Connected by's anchor) */
const toyDraws = (toy: Toy) => {
  switch (toy.kind) {
    case 'versus':
      return {
        anchors: [],
        ids: toy.pairs.flatMap((pair) => [pair.left.id, pair.right.id]),
      };
    case 'whats-on':
      return { anchors: [], ids: seriesIds(toy.channels) };
    case 'where-set':
      return { anchors: [], ids: seriesIds(toy.places) };
    case 'connected-by':
      return {
        anchors: toy.paths.slice(0, 1).map((path) => showIdsOfPath(path)[0]!),
        ids: toy.paths.flatMap((path) => showIdsOfPath(path).slice(1)),
      };
  }
};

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
    row('hidden gems', ownIds(listed(await rows.hiddenGems))),
  );
  const feature = await rows.feature;
  out.push(row('feature', isUnavailable(feature) ? [] : featureIds(feature)));
  out.push(
    row('new this week', seriesIds(listed(await rows.newThisWeek))),
    row('premieres', seriesIds(listed(await rows.premieres))),
  );
  const slot = await settle(rows.toy);
  const toy =
    slot === 'failed' || isUnavailable(slot.value) ? null : slot.value;
  if (toy?.kind === 'toy') {
    const { anchors, ids } = toyDraws(toy.toy);
    out.push(row('toy', ids, anchors));
  }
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
  if (toy?.kind === 'if-you-liked') {
    out.push(
      row('if you liked', seriesIds(toy.data.items), [toy.data.source!.id]),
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

const pageArb = fc.tuple(dayArb, fc.option(viewerArb, { nil: undefined }));

describe('planHome (properties)', () => {
  it('no row draws a show a row above it draws or starts from (home-1)', async () => {
    await fc.assert(
      fc.asyncProperty(pageArb, async ([day, viewer]) => {
        const { page } = await plan(day, viewer);
        page.forEach((row, index) => {
          if (row.exempt) {
            return;
          }
          const above = claimedAbove(page, index);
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
          for (const key of Object.keys(sharedOf(day)) as Array<
            keyof SharedSources
          >) {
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

  it('a failed shared read draws its failed state, whoever is looking; the toy’s unless If you liked holds the slot, What to binge’s unless the viewer’s own are enough', async () => {
    await fc.assert(
      fc.asyncProperty(pageArb, async ([day, viewer]) => {
        const { rows } = await plan(day, viewer);
        for (const key of Object.keys(day) as Array<keyof Day>) {
          const row = await rows[key];
          // If you liked holds the slot only with picks left to draw
          const liked =
            key === 'toy' &&
            !isUnavailable(row) &&
            !!row &&
            'kind' in row &&
            row.kind === 'if-you-liked';
          // the viewer's own may be enough for What to binge
          const theirs = key === 'bingeWall' && !isUnavailable(row) && !!viewer;
          expect({ key, unavailable: isUnavailable(row) }).toEqual({
            key,
            unavailable: !liked && !theirs && isUnavailable(day[key]),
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
          const inAnyList = (id: number) =>
            watchedOrListed(id) ||
            has(library.inProgress)(id) ||
            has(library.favorites)(id);
          const named = (name: string) =>
            page.find((row) => row.name === name)?.ids ?? [];

          expect(named('top picks').filter(watchedOrListed)).toEqual([]);
          expect(named('hidden gems').filter(watchedOrListed)).toEqual([]);
          expect(named('pick').filter(startedOrDone)).toEqual([]);
          const walls = listed(await rows.bingeWall).flatMap(
            (wall) => wall.picks,
          );
          expect(
            seriesIds(walls.filter(({ own }) => own === null)).filter(
              (id) => startedOrDone(id) || has(library.watchlist)(id),
            ),
          ).toEqual([]);
          const slot = await rows.toy;
          if (!isUnavailable(slot) && slot?.kind === 'toy') {
            const { toy } = slot;
            if (toy.kind === 'versus') {
              expect(toyDraws(toy).ids.filter(inAnyList)).toEqual([]);
            }
            if (toy.kind === 'connected-by') {
              expect(
                toy.paths
                  .map((path) => showIdsOfPath(path).at(-1)!)
                  .filter(inAnyList),
              ).toEqual([]);
            }
          }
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

  it('a shared shows row keeps its count from further down its own list, past what is drawn above and what the viewer’s library rules out for it (home-6, home-8 for the rows above the toy, home-12)', async () => {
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
          // Top Picks and Hidden gems: not finished, not on the watchlist;
          // Pick one: not started or finished (a watchlist show stays)
          const finishedOrListed = (id: number) =>
            has(library.watched)(id) || has(library.watchlist)(id);
          const startedOrFinished = (id: number) =>
            has(library.watched)(id) || has(library.inProgress)(id);
          const rows = [
            ['top picks', day.topPicks, 20, finishedOrListed],
            ['pick', day.pick, 7, startedOrFinished],
            ['hidden gems', day.hiddenGems, 20, finishedOrListed],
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
      hiddenGems: length(25),
      liked: fc.option(length(8), { nil: null }),
      more: length(25),
      paths: length(6),
      pick: length(12),
      premieres: length(25),
      spotlight: length(15),
      topPicks: length(25),
    });
    const picksFrom = (source: number, count: number): BecauseYouWatched => ({
      items: range(source + 1, count).map((id) => ({
        reason: { kind: 'recommendation' as const, label: '' },
        series: show(id),
      })),
      source: {
        from: 'watched' as const,
        id: source,
        series: show(source),
        title: `Show ${source}`,
      },
    });
    await fc.assert(
      fc.asyncProperty(sparse, async (n) => {
        const day: Day = {
          bingeWall: [],
          feature: null,
          hiddenGems: range(400, n.hiddenGems).map(show),
          newThisWeek: [],
          pick: range(300, n.pick).map(show),
          premieres: range(500, n.premieres).map((id) => premiereOf(id, false)),
          spotlight: range(100, n.spotlight).map(show),
          topPicks: range(200, n.topPicks).map(show),
          toy: {
            kind: 'connected-by',
            paths: range(0, n.paths).map((i) => pathOf(600, 700 + i, 800 + i)),
          },
        };
        const rows = planHome(
          sharedOf(day),
          viewerOf({
            ...EMPTY_VIEWER,
            becauseYouWatched: picksFrom(1100, n.byw),
            ifYouLiked: n.liked === null ? null : picksFrom(900, n.liked),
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
        expect(ownIds(listed(await rows.hiddenGems))).toEqual(
          head(range(400, n.hiddenGems), 20),
        );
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
        // the toy slot: If you liked's four when it has picks, else the toy
        const slot = await rows.toy;
        if (isUnavailable(slot)) {
          throw new Error('an answered toy never plans as unavailable');
        }
        if (n.liked) {
          expect(slot?.kind).toBe('if-you-liked');
          if (slot?.kind === 'if-you-liked') {
            expect(seriesIds(slot.data.items)).toEqual(
              head(range(901, n.liked), 4),
            );
          }
        } else if (n.paths === 0) {
          expect(slot).toBeNull();
        } else {
          expect(slot?.kind === 'toy' && slot.toy).toEqual({
            kind: 'connected-by',
            paths: day.toy && 'paths' in day.toy ? head(day.toy.paths, 3) : [],
          });
        }
      }),
      RUNS,
    );
  });

  it('Connected by: one start, its anchor; the viewer’s own start first; every end new to the viewer (home-20)', async () => {
    // the shows on the way and the ends reach past the rows above's ids,
    // so the toy mostly has a path left to draw (about one run in five
    // with the page's own ids)
    const wideId = fc.integer({ max: ID_MAX + 15, min: 1 });
    const connectedDay = dayArb.chain((day) =>
      pathsFrom(anId, wideId).map((paths) => ({
        ...day,
        toy: { kind: 'connected-by', paths } as Toy,
      })),
    );
    const withOwnPaths = fc
      .tuple(
        viewerArb,
        fc.oneof(fc.constant([]), pathsFrom(fc.constant(ID_MAX + 16), wideId)),
      )
      .map(([viewer, ownPaths]): Viewer => ({ ...viewer, ownPaths }));
    await fc.assert(
      fc.asyncProperty(connectedDay, withOwnPaths, async (day, viewer) => {
        const { rows } = await plan(day, viewer);
        const slot = await rows.toy;
        if (
          isUnavailable(slot) ||
          slot?.kind !== 'toy' ||
          slot.toy.kind !== 'connected-by'
        ) {
          return;
        }
        const starts = new Set(
          slot.toy.paths.map((path) => showIdsOfPath(path)[0]),
        );
        expect(starts.size).toBe(1);
        expect(slot.toy.paths.length).toBeLessThanOrEqual(3);
        const [start] = starts;
        const library = viewer.library;
        if (library) {
          const lists = [
            ...library.favorites,
            ...library.inProgress,
            ...library.watched,
            ...library.watchlist,
          ];
          for (const path of slot.toy.paths) {
            expect(lists).not.toContain(showIdsOfPath(path).at(-1));
          }
        }
        const ownStart =
          viewer.ownPaths[0] && showIdsOfPath(viewer.ownPaths[0])[0];
        // the day's start only when none of the viewer's own paths is left
        if (start !== ownStart && viewer.ownPaths.length > 0) {
          const ownOffered = viewer.ownPaths.filter((path) => {
            const end = showIdsOfPath(path).at(-1)!;
            return (
              !library ||
              ![
                ...library.favorites,
                ...library.inProgress,
                ...library.watched,
                ...library.watchlist,
              ].includes(end)
            );
          });
          const page = await chainRows(rows, viewer);
          const above = claimedAbove(
            page,
            page.findIndex((row) => row.name === 'toy'),
          );
          expect(
            ownOffered.filter((path) =>
              showIdsOfPath(path)
                .slice(1)
                .every((id) => !above.has(id)),
            ),
          ).toEqual([]);
        }
      }),
      { ...RUNS, numRuns: 300 },
    );
  });

  it('What’s on keeps a channel while one of its picks is free: it takes the first no row above and no channel before it shows, and steps aside only when they show every one (home-22)', async () => {
    const whatsOnDay = dayArb.chain((day) =>
      fc
        .array(fc.tuple(anId, fc.array(anId, { maxLength: 3 })), {
          maxLength: 6,
          minLength: 1,
        })
        .map((list) => ({
          ...day,
          toy: {
            channels: list.map(([id, others], index) => ({
              network: {
                id: index + 1,
                logo: '',
                logoKind: 'icon',
                name: 'N',
                wordmark: '',
              },
              others: others.map(show),
              series: show(id),
            })),
            kind: 'whats-on',
          } as Toy,
        })),
    );
    await fc.assert(
      fc.asyncProperty(whatsOnDay, async (day) => {
        const { page, rows } = await plan(day);
        const toyAt = page.findIndex((row) => row.name === 'toy');
        const used = claimedAbove(page, toyAt < 0 ? page.length : toyAt);
        const expected: Array<readonly [number, number]> = [];
        if (day.toy?.kind === 'whats-on') {
          for (const channel of day.toy.channels) {
            const pick = [channel.series, ...(channel.others ?? [])].find(
              (series) => !used.has(series.id),
            );
            if (pick) {
              expected.push([channel.network.id, pick.id]);
              used.add(pick.id);
            }
          }
        }
        const slot = await rows.toy;
        const drawn =
          !isUnavailable(slot) &&
          slot?.kind === 'toy' &&
          slot.toy.kind === 'whats-on'
            ? slot.toy.channels.map(
                (channel) => [channel.network.id, channel.series.id] as const,
              )
            : [];
        expect(drawn).toEqual(expected);
      }),
      RUNS,
    );
  });

  it('Connected by’s start is claimed: no row below the toy draws it (home-20)', async () => {
    const connectedDay = dayArb.chain((day) =>
      pathsFrom(anId).map((paths) => ({
        ...day,
        toy: { kind: 'connected-by', paths } as Toy,
      })),
    );
    // More genre offers every show there is
    const everything: MoreGenre = {
      genre: { id: 18, name: 'Drama' },
      items: Array.from({ length: ID_MAX }, (_, index) => show(index + 1)),
      share: { matching: 2, sampled: 4 },
    };
    await fc.assert(
      fc.asyncProperty(connectedDay, async (day) => {
        const { rows } = await plan(day, {
          ...EMPTY_VIEWER,
          moreGenre: everything,
        });
        const slot = await rows.toy;
        fc.pre(!isUnavailable(slot) && slot?.kind === 'toy');
        if (isUnavailable(slot) || slot?.kind !== 'toy') {
          return;
        }
        const [start] = toyDraws(slot.toy).anchors;
        const more = await rows.moreGenre;
        expect(ownIds(more?.items ?? [])).not.toContain(start);
      }),
      RUNS,
    );
  });

  it('one-show features draw one of their picks with the kind kept; Where-set features a place it draws; the Countdown never more chips than it had (home-21)', async () => {
    await fc.assert(
      fc.asyncProperty(pageArb, async ([day, viewer]) => {
        const { rows } = await plan(day, viewer);
        const feature = await rows.feature;
        const raw = day.feature;
        if (isUnavailable(raw) || !raw) {
          expect(feature).toEqual(raw);
          return;
        }
        if (isUnavailable(feature)) {
          throw new Error('an answered feature never plans as unavailable');
        }
        if (raw.kind === 'archive' || raw.kind === 'stills') {
          const choices = [
            raw.series.id,
            ...(raw.alternates ?? []).map((a) => a.series.id),
          ];
          if (feature) {
            expect(feature.kind).toBe(raw.kind);
            expect(choices).toContain(featureIds(feature)[0]);
          }
        }
        if (raw.kind === 'countdown' && feature?.kind === 'countdown') {
          const chips = feature.premieres;
          expect(chips.length).toBeLessThanOrEqual(raw.premieres.length);
          expect(new Set(seriesIds(chips)).size).toBe(chips.length);
          for (const chip of chips) {
            expect(chip.isBig).toBe(true);
            expect(chip.series.backdropImage).toBeTruthy();
            expect(chip.daysAway).toBeGreaterThanOrEqual(0);
          }
        }
        const slot = await rows.toy;
        if (
          !isUnavailable(slot) &&
          slot?.kind === 'toy' &&
          slot.toy.kind === 'where-set'
        ) {
          expect(slot.toy.places.map((place) => place.slug)).toContain(
            slot.toy.featured,
          );
        }
      }),
      RUNS,
    );
  });

  it('a personal row with nothing of its own is null at once, never waiting for the rows above (home-17)', async () => {
    const never = new Promise<never>(() => {});
    const stuck: SharedSources = {
      bingeWall: never,
      feature: never,
      hiddenGems: never,
      newThisWeek: never,
      pick: never,
      premieres: never,
      spotlight: never,
      topPicks: never,
      toy: never,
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
    const empty = sharedOf({
      bingeWall: [],
      feature: null,
      hiddenGems: [],
      newThisWeek: [],
      pick: [],
      premieres: [],
      spotlight: [],
      topPicks: [],
      toy: null,
    });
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

// What a claim changes: the rows below a toy If you liked hides, and Did you
// know's deal

const EMPTY_DAY: Day = {
  bingeWall: [],
  feature: null,
  hiddenGems: [],
  newThisWeek: [],
  pick: [],
  premieres: [],
  spotlight: [],
  topPicks: [],
  toy: null,
};

describe('planHome (what a claim changes)', () => {
  /**
   * home-8 (a): on an If you liked day the toy draws nowhere, so it claims
   * nothing; If you liked holds the slot whenever it has picks left after
   * the shared rows and Because you watched as they draw without the toy
   */
  it('a personal row skips only what a row on screen draws; If you liked holds the slot whenever it has picks left (home-8a)', async () => {
    const PERSONAL = ['because you watched', 'if you liked', 'more genre'];
    const free = (ids: ReadonlyArray<number>, above: ReadonlySet<number>) =>
      ids.filter((id) => !above.has(id));
    const picksLeft = (
      data: BecauseYouWatched | null,
      above: ReadonlySet<number>,
      limit: number,
    ) =>
      data?.source ? free(seriesIds(data.items), above).slice(0, limit) : [];
    await fc.assert(
      fc.asyncProperty(dayArb, viewerArb, async (day, anyone) => {
        // their own part of What to binge moves only the wall (below)
        const viewer = { ...anyone, bingeWall: [] };
        const { page } = await plan(day, viewer);
        const shared = page.filter(
          (row) => row.name !== 'toy' && !PERSONAL.includes(row.name),
        );
        const sharedClaims = claimedAbove(shared, shared.length);
        const byw = picksLeft(viewer.becauseYouWatched, sharedClaims, 20);
        const likedAbove = new Set([
          ...sharedClaims,
          ...byw,
          ...(byw.length > 0 ? [viewer.becauseYouWatched.source!.id] : []),
        ]);
        const liked = picksLeft(viewer.ifYouLiked, likedAbove, 4);
        const named = (name: string) =>
          page.findIndex((row) => row.name === name);
        expect(page[named('if you liked')]?.ids ?? []).toEqual(liked);
        if (liked.length > 0) {
          expect(named('toy')).toBe(-1);
        }
        // Because you watched and More genre against the rows on screen above
        const at = (name: string, below: ReadonlyArray<string>) => {
          const index = named(name);
          if (index >= 0) {
            return index;
          }
          const next = page.findIndex((row) => below.includes(row.name));
          return next >= 0 ? next : page.length;
        };
        const bywAt = at('because you watched', ['if you liked', 'more genre']);
        expect(page[named('because you watched')]?.ids ?? []).toEqual(
          picksLeft(viewer.becauseYouWatched, claimedAbove(page, bywAt), 20),
        );
        const moreAt = at('more genre', []);
        expect(page[named('more genre')]?.ids ?? []).toEqual(
          viewer.moreGenre.genre
            ? free(
                ownIds(viewer.moreGenre.items),
                claimedAbove(page, moreAt),
              ).slice(0, 20)
            : [],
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

  it('a toy If you liked hides claims nothing: More genre draws the Versus pair’s shows (home-8a)', async () => {
    const { page } = await plan(
      {
        ...EMPTY_DAY,
        toy: {
          kind: 'versus',
          pairs: [{ left: versusSide(5), right: versusSide(6) }],
        },
      },
      {
        ...EMPTY_VIEWER,
        ifYouLiked: {
          items: [
            {
              reason: { kind: 'recommendation', label: '' },
              series: show(7),
            },
          ],
          source: {
            from: 'watched',
            id: 9,
            series: show(9),
            title: 'Show 9',
          },
        },
        moreGenre: {
          genre: { id: 18, name: 'Drama' },
          items: [show(5), show(6)],
          share: { matching: 2, sampled: 4 },
        },
      },
    );
    expect(
      page
        .filter((row) => row.ids.length > 0)
        .map((row) => [row.name, row.ids]),
    ).toEqual([
      ['if you liked', [7]],
      ['more genre', [5, 6]],
    ]);
  });

  /**
   * home-19: the API deals Did you know so neighbouring facts differ, round
   * the circle too whenever it can; a claim that drops a fact deals the
   * shows left again by the same rule (`factDeck`)
   */
  it('Did you know’s facts left after the claim alternate as the API deals them: neighbours differ, the wrap too whenever the circle can (home-19)', async () => {
    const running = (id: number) =>
      ({
        ...show(id),
        firstAirDate: '2020-03-01',
        lastAirDate: '',
        numberOfEpisodes: 10,
        status: 'Returning Series',
      }) as TvSeries;
    const ranForYears = (id: number) =>
      ({
        ...show(id),
        firstAirDate: '2008-03-01',
        lastAirDate: '2014-06-01',
        nextEpisodeToAir: null,
        numberOfEpisodes: 60,
        status: 'Ended',
      }) as TvSeries;
    // the oracle's own years rule: ended, and two years or more on air
    const tellsYears = (series: TvSeries) =>
      series.status === 'Ended' && series.lastAirDate !== '';
    const deckArb = fc
      .uniqueArray(fc.tuple(anId, fc.boolean()), {
        maxLength: 8,
        minLength: 2,
        selector: ([id]) => id,
      })
      .map((shows) => {
        const series = shows.map(([id, years]) =>
          years ? ranForYears(id) : running(id),
        );
        return {
          feature: { facts: factDeck(series), kind: 'did-you-know' } as const,
          series,
        };
      });
    await fc.assert(
      fc.asyncProperty(
        dayArb,
        fc.option(viewerArb, { nil: undefined }),
        deckArb,
        async (day, viewer, deck) => {
          const { rows } = await plan(
            { ...day, feature: deck.feature },
            viewer,
          );
          const feature = await rows.feature;
          if (isUnavailable(feature) || feature?.kind !== 'did-you-know') {
            return;
          }
          if (feature.facts.length === deck.feature.facts.length) {
            // nothing drawn above: the API's deck as it came
            expect(feature).toEqual(deck.feature);
          }
          const types = feature.facts.map((fact) => fact.type);
          types.slice(1).forEach((type, index) => {
            expect(type).not.toBe(types[index]);
          });
          const left = feature.facts.map((fact) => fact.series);
          if (
            types.length >= 2 &&
            (types.length % 2 === 0 || left.some(tellsYears))
          ) {
            expect(types.at(-1)).not.toBe(types[0]);
          }
        },
      ),
      RUNS,
    );
  });

  it('Did you know deals the shows left again: hours, episodes, hours with the episodes show above draws hours, episodes (home-19)', async () => {
    const running = (id: number) =>
      ({
        ...show(id),
        firstAirDate: '2020-03-01',
        lastAirDate: '',
        numberOfEpisodes: 12,
        status: 'Returning Series',
      }) as TvSeries;
    const { rows } = await plan({
      ...EMPTY_DAY,
      feature: {
        facts: factDeck([running(1), running(2), running(3)]),
        kind: 'did-you-know',
      },
      // the episodes fact's show is in the spotlight, above the feature
      spotlight: [show(2)],
    });
    const feature = await rows.feature;
    expect(
      !isUnavailable(feature) && feature?.kind === 'did-you-know'
        ? feature.facts.map((each) => [each.series.id, each.type, each.value])
        : feature,
    ).toEqual([
      // 12 episodes of 45 minutes: 9 hours
      [1, 'hours', 9],
      [3, 'episodes', 12],
    ]);
  });

  it('Did you know dealt again keeps each show’s mean runtime: a long finale never comes back as its hours', async () => {
    const running = (id: number) =>
      ({
        ...show(id),
        firstAirDate: '2020-03-01',
        lastAirDate: '',
        // a 93-minute finale; the episodes' mean is 60
        lastEpisodeToAir: { runtime: 93 },
        numberOfEpisodes: 12,
        status: 'Returning Series',
      }) as TvSeries;
    const series = [running(1), running(2), running(3)];
    const { rows } = await plan({
      ...EMPTY_DAY,
      feature: {
        facts: factDeck(series, () => 60),
        kind: 'did-you-know',
      },
      spotlight: [show(2)],
    });
    const feature = await rows.feature;
    expect(
      !isUnavailable(feature) && feature?.kind === 'did-you-know'
        ? feature.facts.map((each) => [each.series.id, each.type, each.value])
        : feature,
    ).toEqual([
      // 12 episodes of 60 minutes: 12 hours, not 19
      [1, 'hours', 12],
      [3, 'episodes', 12],
    ]);
  });
});
