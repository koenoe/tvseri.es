import { MIN_POSTERS } from '@tvseri.es/constants';
import type {
  BecauseYouWatched,
  ConnectedPath,
  DidYouKnowFact,
  Feature,
  LibraryIds,
  MoreGenre,
  NewRelease,
  Premiere,
  Toy,
  TvSeries,
} from '@tvseri.es/schemas';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { isUnavailable, type Unavailable } from '@/lib/cache/unavailable';

import {
  type HomeRows,
  planHome,
  type SharedSources,
  type ViewerSources,
} from './rows';

const RUNS = { numRuns: 120, seed: 20261130 } as const;

// ---------------------------------------------------------------------------
// A generated day: every shared read and a viewer's reads, over a small id
// space so the same show turns up in several rows
// ---------------------------------------------------------------------------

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
/** A shared read: mostly an answer, sometimes the failed state */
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
const bingeShow = (id: number) => ({
  episodeRuntime: 50,
  numberOfEpisodes: 8,
  seasons: [8],
  series: show(id),
  totalMinutes: 400,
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
  fc.tuple(anId, uniqueIds(4)).map(
    ([id, rest]): Feature => ({
      episodeRuntime: 50,
      kind: 'binge',
      numberOfEpisodes: 8,
      series: show(id),
      shows: rest.map(bingeShow),
      totalMinutes: 400,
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
/** start, the show on the way, end */
const pathOf = (start: number, via: number, end: number): ConnectedPath => ({
  nodes: [node(start), PERSON, node(via), PERSON, node(end)],
  steps: 2,
});
/** Paths from one start, as the API answers them */
const pathsFrom = (start: fc.Arbitrary<number>) =>
  fc
    .tuple(start, fc.array(fc.tuple(anId, anId), { maxLength: 6 }))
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

type Day = Readonly<{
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
  ifYouLiked: BecauseYouWatched | null;
  moreGenre: MoreGenre;
  ownPaths: ReadonlyArray<ConnectedPath>;
}>;

const viewerArb: fc.Arbitrary<Viewer> = fc.record({
  becauseYouWatched: picksArb,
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
  continueWatching: [],
  ifYouLiked: null,
  library: null,
  moreGenre: { genre: null, items: [], share: { matching: 0, sampled: 0 } },
  ownPaths: [],
  thisWeek: [],
};

// ---------------------------------------------------------------------------
// The planned page, read back row by row in chain order
// ---------------------------------------------------------------------------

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
const seriesIds = (items: ReadonlyArray<Readonly<{ series: TvSeries }>>) =>
  items.map((item) => item.series.id);

const showIdsOfPath = (path: ConnectedPath) =>
  path.nodes.flatMap((n) => (n.type === 'show' ? [n.series.id] : []));

const featureIds = (feature: Feature | null): number[] => {
  switch (feature?.kind) {
    case 'archive':
    case 'stills':
      return [feature.series.id];
    case 'countdown':
      return seriesIds(feature.premieres);
    case 'binge':
      return feature.shows.length > 0
        ? seriesIds(feature.shows)
        : [feature.series.id];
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

/** One row on screen: the shows it draws, and those it starts from */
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

/** The shows every row above `index` puts on screen or starts from */
const claimedAbove = (page: ReadonlyArray<Drawn>, index: number) =>
  new Set(page.slice(0, index).flatMap((row) => [...row.ids, ...row.anchors]));

const plan = async (day: Day, viewer?: Viewer) => {
  const rows = planHome(sharedOf(day), viewer && viewerOf(viewer));
  return { page: await chainRows(rows, viewer), rows };
};

const pageArb = fc.tuple(dayArb, fc.option(viewerArb, { nil: undefined }));

// ---------------------------------------------------------------------------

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
          const feature = await rows.feature;
          if (
            !isUnavailable(feature) &&
            feature?.kind === 'binge' &&
            feature.shows.length > 0
          ) {
            expect(seriesIds(feature.shows).filter(watchedOrListed)).toEqual(
              [],
            );
          }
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

  it('a shared row with room keeps its count from further down its own list (home-6, home-8 for the rows above the toy)', async () => {
    await fc.assert(
      fc.asyncProperty(
        dayArb,
        fc.option(viewerArb, { nil: undefined }),
        async (day, viewer) => {
          // no library: a row skips only what is drawn above it
          const signedIn = viewer && { ...viewer, library: null };
          const { page } = await plan(day, signedIn);
          const rows = [
            ['top picks', day.topPicks, 20],
            ['pick', day.pick, 7],
            ['hidden gems', day.hiddenGems, 20],
          ] as const;
          for (const [name, raw, limit] of rows) {
            const index = page.findIndex((row) => row.name === name);
            const above = claimedAbove(page, index);
            const free = ownIds(listed(raw)).filter((id) => !above.has(id));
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

  it('Connected by: one start, its anchor; the viewer’s own start first; every end new to the viewer (home-20)', async () => {
    const connectedDay = dayArb.chain((day) =>
      pathsFrom(anId).map((paths) => ({
        ...day,
        toy: { kind: 'connected-by', paths } as Toy,
      })),
    );
    await fc.assert(
      fc.asyncProperty(connectedDay, viewerArb, async (day, viewer) => {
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
        if (raw.kind === 'binge' && raw.shows.length === 0 && feature) {
          expect(feature).toBe(raw);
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

// ---------------------------------------------------------------------------
// Open bugs, kept as failing properties: each flips to a pass when fixed
// ---------------------------------------------------------------------------

describe('planHome (open bugs)', () => {
  /**
   * home-8 (a): on an If you liked day the toy isn't on screen, yet its
   * chain row still claims its shows, so More genre skips shows drawn
   * nowhere. Counterexample: a Versus pair (5, 6), If you liked with 7,
   * More genre [5, 6] draws nothing.
   */
  it.fails('a personal row skips only what a row on screen draws (home-8a)', async () => {
    await fc.assert(
      fc.asyncProperty(dayArb, viewerArb, async (day, viewer) => {
        const { page } = await plan(day, { ...viewer, library: null });
        const index = page.findIndex((row) => row.name === 'more genre');
        fc.pre(
          index >= 0 ||
            (!!viewer.moreGenre.genre && viewer.moreGenre.items.length > 0),
        );
        const above = claimedAbove(page, index >= 0 ? index : page.length);
        const free = ownIds(viewer.moreGenre.items).filter(
          (id) => !above.has(id),
        );
        expect(index >= 0 ? page[index]!.ids : []).toEqual(free.slice(0, 20));
      }),
      RUNS,
    );
  });

  /**
   * home-19: the API deals Did you know so neighbouring facts never share a
   * type (wrapping); the claim pass drops facts drawn above without dealing
   * again. Counterexample: hours, episodes, hours with the episodes show in
   * the spotlight leaves hours beside hours.
   */
  it.fails('Did you know keeps neighbouring facts of different types (home-19)', async () => {
    const alternating = fc
      .uniqueArray(anId, { maxLength: 6, minLength: 2 })
      .map(
        (ids): Feature => ({
          facts: ids.map(
            (id, index): DidYouKnowFact => ({
              series: show(id),
              // even decks alternate cleanly, also across the wrap
              type: index % 2 === 0 ? 'hours' : 'episodes',
              value: 1,
            }),
          ),
          kind: 'did-you-know',
        }),
      )
      .filter(
        (feature) =>
          feature.kind === 'did-you-know' && feature.facts.length % 2 === 0,
      );
    await fc.assert(
      fc.asyncProperty(dayArb, alternating, async (day, deck) => {
        const { rows } = await plan({ ...day, feature: deck });
        const feature = await rows.feature;
        if (
          isUnavailable(feature) ||
          feature?.kind !== 'did-you-know' ||
          feature.facts.length < 2
        ) {
          return;
        }
        const types = feature.facts.map((fact) => fact.type);
        types.forEach((type, index) => {
          expect(type).not.toBe(types[(index + 1) % types.length]);
        });
      }),
      RUNS,
    );
  });
});
