import type { ListState } from '@tvseri.es/utils';
import { lastWatchOf } from '@tvseri.es/utils';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { type ListWrites, listPlaceOf, listWrites, type Plan } from './writes';

fc.configureGlobal({ numRuns: 300, seed: 20261130 });

const tvSeries = fc.record({
  id: fc.integer({ max: 1_000_000, min: 1 }),
  numberOfAiredEpisodes: fc.nat({ max: 100 }),
  posterPath: fc.constantFrom('/p.jpg', ''),
  slug: fc.constantFrom('show', 'another-show'),
  status: fc.constantFrom('Ended', 'Returning Series', 'Canceled'),
  title: fc.constantFrom('Show', 'Another show'),
});

const state = fc.constantFrom<ListState>('watched', 'in_progress', 'none');
const time = fc.integer({ max: 2_000_000_000_000, min: 1 });

const plan: fc.Arbitrary<Plan> = fc.record({
  lastWatchedAt: fc.option(time, { nil: null }),
  over: fc.boolean(),
  regularCount: fc.nat({ max: 50 }),
  state,
  tvSeries,
});

/**
 * The list a plan places a show in, written out by hand (the transition
 * table, rows 1, 2 and 4): caught up is Finished only once the series is
 * over, Up to date while it runs
 */
const expectedList = ({ over, state: s }: Plan) =>
  s === 'none'
    ? null
    : s === 'in_progress'
      ? 'IN_PROGRESS'
      : over
        ? 'WATCHED'
        : 'UP_TO_DATE';

const PLACED = ['IN_PROGRESS', 'UP_TO_DATE', 'WATCHED'] as const;

type Lists = Readonly<{
  IN_PROGRESS: boolean;
  UP_TO_DATE: boolean;
  WATCHED: boolean;
  RESUMING_SOON: boolean;
  WATCHLIST: boolean;
  PARKED: boolean;
}>;

/**
 * A show's place in each list as the executors leave it: the put, the
 * removals and the watchlist entry parked or put back (a parked entry
 * comes back; none parked, nothing comes back)
 */
const execute = (lists: Lists, writes: ListWrites): Lists => {
  const removed = new Set<string>([...writes.remove, ...writes.alsoRemove]);
  const next = {
    IN_PROGRESS: lists.IN_PROGRESS && !removed.has('IN_PROGRESS'),
    PARKED: lists.PARKED,
    RESUMING_SOON: lists.RESUMING_SOON && !removed.has('RESUMING_SOON'),
    UP_TO_DATE: lists.UP_TO_DATE && !removed.has('UP_TO_DATE'),
    WATCHED: lists.WATCHED && !removed.has('WATCHED'),
    WATCHLIST: lists.WATCHLIST,
  };
  if (writes.put) {
    next[writes.put.listId] = true;
  }
  if (writes.watchlist === 'park') {
    next.PARKED = lists.PARKED || lists.WATCHLIST;
    next.WATCHLIST = false;
  } else {
    next.WATCHLIST = lists.WATCHLIST || lists.PARKED;
    next.PARKED = false;
  }
  return next;
};

/**
 * Any lists a show can be found in: RESUMING_SOON only beside a caught-up
 * list (Up to date, or Finished as stored before Up to date existed)
 */
const lists: fc.Arbitrary<Lists> = fc
  .record({
    IN_PROGRESS: fc.boolean(),
    PARKED: fc.boolean(),
    RESUMING_SOON: fc.boolean(),
    UP_TO_DATE: fc.boolean(),
    WATCHED: fc.boolean(),
    WATCHLIST: fc.boolean(),
  })
  .map((value) => ({
    ...value,
    RESUMING_SOON: value.RESUMING_SOON && (value.UP_TO_DATE || value.WATCHED),
  }));

describe('listWrites (lists-1, lists-2, lists-10)', () => {
  it("puts the show's own list fields, the same on every run", () => {
    fc.assert(
      fc.property(plan, fc.option(time), (input, placedAt) => {
        const writes = listWrites(input, placedAt ?? undefined);
        expect(writes).toEqual(
          listWrites(structuredClone(input), placedAt ?? undefined),
        );
        if (input.state !== 'none') {
          const { id, posterPath, slug, status, title } = input.tvSeries;
          expect(writes.put).toMatchObject({
            id,
            posterPath,
            slug,
            status,
            title,
          });
        }
      }),
    );
  });

  it('puts a show in exactly one of In progress, Up to date and Finished (Finished only once over), or in none; running it twice changes nothing more', () => {
    fc.assert(
      fc.property(plan, lists, (input, before) => {
        const writes = listWrites(input);
        const once = execute(before, writes);
        expect(execute(once, writes)).toEqual(once);
        const target = expectedList(input);
        expect(writes.put?.listId ?? null).toBe(target);
        for (const list of PLACED) {
          expect(once[list]).toBe(list === target);
        }
      }),
    );
  });

  it('keeps Resuming soon inside Up to date: whatever leaves Up to date leaves it too', () => {
    fc.assert(
      fc.property(plan, lists, (input, before) => {
        const after = execute(before, listWrites(input));
        expect(!after.RESUMING_SOON || after.UP_TO_DATE).toBe(true);
      }),
    );
  });

  it('a show caught up on a running series keeps its Resuming soon', () => {
    fc.assert(
      fc.property(
        plan.filter(({ over, state: s }) => s === 'watched' && !over),
        lists,
        (input, before) => {
          const after = execute(before, listWrites(input));
          expect(after.RESUMING_SOON).toBe(before.RESUMING_SOON);
        },
      ),
    );
  });

  it('parks the watchlist entry on every placement and puts it back only when nothing regular is watched', () => {
    fc.assert(
      fc.property(plan, lists, (input, before) => {
        const after = execute(before, listWrites(input));
        expect(after.WATCHLIST).toBe(
          input.state === 'none' && (before.WATCHLIST || before.PARKED),
        );
        expect(listWrites(input).watchlist).toBe(
          input.state === 'none' ? 'restore' : 'park',
        );
      }),
    );
  });

  it('places the show at its last watch unless the nightly job surfaces it now', () => {
    fc.assert(
      fc.property(
        plan.filter(
          ({ state: s, lastWatchedAt }) =>
            s !== 'none' && lastWatchedAt !== null,
        ),
        fc.option(time, { nil: undefined }),
        (input, placedAt) => {
          expect(listWrites(input, placedAt).put?.createdAt).toBe(
            placedAt ?? input.lastWatchedAt,
          );
        },
      ),
    );
  });
});

type Watch = Readonly<{
  seasonNumber: number;
  episodeNumber: number;
  watchedAt: number;
  dateUnknown?: boolean;
}>;

/** Times far apart, and a few close ones so watches tie */
const watchedAt = fc.oneof(time, fc.integer({ max: 20, min: 1 }));

const watch = (
  seasons: fc.Arbitrary<number>,
  undated: fc.Arbitrary<boolean | undefined>,
): fc.Arbitrary<Watch> =>
  fc.record({
    dateUnknown: undated,
    episodeNumber: fc.integer({ max: 30, min: 1 }),
    seasonNumber: seasons,
    watchedAt,
  });

// `dateUnknown` may be missing as well as false
const anyWatch = watch(
  fc.integer({ max: 4, min: 0 }),
  fc.constantFrom(undefined, false, true),
);
const special = watch(fc.constant(0), fc.boolean());
const undatedRegular = watch(fc.integer({ max: 4, min: 1 }), fc.constant(true));
const datedRegular = watch(fc.integer({ max: 4, min: 1 }), fc.constant(false));

describe('listPlaceOf (lists-4)', () => {
  it('is the newest dated regular watch (the one lastWatchOf names); with only undated ones, the newest of those; null with none', () => {
    fc.assert(
      fc.property(fc.array(anyWatch, { maxLength: 12 }), (watched) => {
        const regular = watched.filter((w) => w.seasonNumber > 0);
        const dated = regular.filter((w) => !w.dateUnknown);
        const newest = (ws: ReadonlyArray<Watch>) =>
          ws.reduce((max, w) => Math.max(max, w.watchedAt), 0);
        const expected =
          regular.length === 0
            ? null
            : dated.length > 0
              ? newest(dated)
              : newest(regular);
        expect(listPlaceOf(watched)).toBe(expected);
        if (dated.length > 0) {
          expect(expected).toBe(lastWatchOf(watched)?.watchedAt);
        }
      }),
    );
  });

  it('a special or an "I don\'t remember" mark never moves a show with a dated regular watch', () => {
    fc.assert(
      fc.property(
        fc.array(anyWatch, { maxLength: 8 }),
        datedRegular,
        fc.array(fc.oneof(special, undatedRegular), {
          maxLength: 5,
          minLength: 1,
        }),
        (watched, oneDated, noise) => {
          const base = [...watched, oneDated];
          expect(listPlaceOf([...base, ...noise])).toBe(listPlaceOf(base));
        },
      ),
    );
  });
});
