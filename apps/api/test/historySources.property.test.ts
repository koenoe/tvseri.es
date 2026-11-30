import {
  CONNECTION_SERVICES,
  PLEX_PROVIDER_NAME,
  syncTagPrefix,
  WATCH_SOURCES,
  type WatchedItem,
  type WatchSource,
  watchSourceOf,
} from '@tvseri.es/schemas';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { getWatched, getWatchedFrom, nearestWatchFrom } from '@/lib/db/watched';

import { db } from './db';
import { request } from './request';
import { OTHER_USER_ID, seedUser, USER_ID } from './seed';

/**
 * History's sources and filtered pages over generated histories (History
 * invariants history-21, -23 to -26, -30 and -32), on the in-memory
 * DynamoDB double, which applies a Query's Limit before its filter and
 * reports ScannedCount as DynamoDB does.
 */

fc.configureGlobal({ numRuns: 40, seed: 20261130 });

const SHOW = 4400;
const pad = (value: number) => String(value).padStart(3, '0');
const BASE = Date.UTC(2024, 0, 1);
const DAY = 86_400_000;

/**
 * What a validated write can store: `source` from WATCH_SOURCES or none
 * (older records), `importId` absent, a UUID or a sync tag, any provider
 */
const storedFieldsArb = fc.record(
  {
    importId: fc.oneof(
      fc.uuid(),
      fc
        .tuple(fc.constantFrom(...CONNECTION_SERVICES), fc.uuid())
        .map(([service, id]) => `${syncTagPrefix(service)}${id}`),
    ),
    source: fc.constantFrom(...WATCH_SOURCES),
    watchProviderName: fc.constantFrom(PLEX_PROVIDER_NAME, 'Netflix', null),
  },
  { requiredKeys: [] },
);

type Fields = Readonly<{
  importId?: string;
  source?: WatchSource;
  watchProviderName?: string | null;
}>;

/** One stored episode of SHOW (episode `n`, unique), watched at `at` */
const record = (n: number, at: number, fields: Fields) => ({
  episodeNumber: n,
  episodeTitle: `Episode ${n}`,
  gsi1pk: `USER#${USER_ID}#SERIES#${SHOW}`,
  gsi1sk: `S001#E${pad(n)}`,
  gsi2pk: `USER#${USER_ID}#WATCHED`,
  gsi2sk: at,
  pk: `USER#${USER_ID}`,
  posterPath: '/p.jpg',
  runtime: 30,
  seasonNumber: 1,
  seriesId: SHOW,
  sk: `SERIES#${SHOW}#S001#E${pad(n)}`,
  slug: 'show',
  title: 'Show',
  userId: USER_ID,
  watchedAt: at,
  watchProviderLogoPath: null,
  ...fields,
});

/** A history: episodes 1…n, days apart, some on the same instant (ties) */
const historyArb = (maxLength: number, size: fc.SizeForArbitrary = 'max') =>
  fc
    .array(
      fc.record({
        day: fc.integer({ max: 120, min: 0 }),
        fields: storedFieldsArb,
        minute: fc.constantFrom(0, 0, 30, 61),
      }),
      { maxLength, size },
    )
    .map((rows) =>
      rows.map(({ day, fields, minute }, index) =>
        record(index + 1, BASE + day * DAY + minute * 60_000, fields),
      ),
    );

const seed = (records: ReadonlyArray<Readonly<Record<string, unknown>>>) => {
  db.reset();
  seedUser();
  seedUser({ id: OTHER_USER_ID });
  db.seed('Watched', records);
};

const rangeArb = fc.option(
  fc
    .tuple(fc.integer({ max: 120, min: 0 }), fc.integer({ max: 120, min: 0 }))
    .map(([a, b]) => ({
      endDate: new Date(BASE + Math.max(a, b) * DAY + DAY - 1),
      startDate: new Date(BASE + Math.min(a, b) * DAY),
    })),
  { nil: undefined },
);

const episodes = (items: ReadonlyArray<Partial<WatchedItem>>) =>
  items.map((item) => item.episodeNumber);

describe('history-21, -25: filtered pages', () => {
  it('follow the cursor to exactly the unfiltered read’s items from the source, once each, in order', async () => {
    await fc.assert(
      fc.asyncProperty(
        historyArb(600),
        fc.constantFrom(...WATCH_SOURCES),
        fc.integer({ max: 100, min: 1 }),
        rangeArb,
        fc.constantFrom('asc' as const, 'desc' as const),
        async (records, from, limit, range, sortDirection) => {
          seed(records);
          const all = await getWatched({
            ...range,
            options: { limit: 10_000, sortDirection },
            userId: USER_ID,
          });
          // history-21: the filter keeps a record exactly when watchSourceOf names the source
          const expected = all.items.filter(
            (item) => watchSourceOf(item) === from,
          );
          const seen: Array<Partial<WatchedItem>> = [];
          let cursor: string | undefined;
          for (let page = 0; page < 1000; page++) {
            const result = await getWatchedFrom({
              ...range,
              from,
              options: { cursor, limit, sortDirection },
              userId: USER_ID,
            });
            expect(result.items.length).toBeLessThanOrEqual(limit);
            seen.push(...result.items);
            if (!result.nextCursor) {
              break;
            }
            cursor = result.nextCursor;
          }
          expect(episodes(seen)).toEqual(episodes(expected));
        },
      ),
    );
  });

  it('read on past the scan cap: an empty page with a cursor, then the rest', async () => {
    const rare = 5300;
    seed(
      Array.from({ length: rare }, (_, index) =>
        record(index + 1, BASE + index * 60_000, {
          source: index === 0 ? 'plex' : 'here',
        }),
      ),
    );
    const first = await getWatchedFrom({
      from: 'plex',
      options: { limit: 20 },
      userId: USER_ID,
    });
    expect(first.items).toEqual([]);
    expect(first.nextCursor).not.toBeNull();
    const second = await getWatchedFrom({
      from: 'plex',
      options: { cursor: first.nextCursor ?? undefined, limit: 20 },
      userId: USER_ID,
    });
    expect(episodes(second.items)).toEqual([1]);
    expect(second.nextCursor).toBeNull();
  });
});

describe('history-26: the nearest watch from a source', () => {
  it('is the oldest after, or the newest before, among the source’s watches', async () => {
    await fc.assert(
      fc.asyncProperty(
        historyArb(80),
        fc.constantFrom(...WATCH_SOURCES),
        fc.integer({ max: 121, min: -1 }),
        fc.option(fc.nat(), { nil: undefined }),
        async (records, from, day, onWatch) => {
          seed(records);
          // midday, or exactly a stored watch (the range's own edge: never "after" itself)
          const at =
            onWatch !== undefined && records.length > 0
              ? (records[onWatch % records.length]?.watchedAt ?? BASE)
              : BASE + day * DAY + 12 * 3_600_000;
          const times = records
            .filter((item) => watchSourceOf(item) === from)
            .map((item) => item.watchedAt);
          const after = times.filter((time) => time > at);
          const before = times.filter((time) => time < at);
          expect(
            await nearestWatchFrom({ after: at, from, userId: USER_ID }),
          ).toBe(after.length ? Math.min(...after) : null);
          expect(
            await nearestWatchFrom({ before: at, from, userId: USER_ID }),
          ).toBe(before.length ? Math.max(...before) : null);
        },
      ),
    );
  });
});

describe('history-26: a filtered range’s first page names the nearest watches outside it', () => {
  it('newer: the source’s oldest watch after the range; older: its newest before; neither on a later page', async () => {
    await fc.assert(
      fc.asyncProperty(
        historyArb(60),
        fc.constantFrom(...WATCH_SOURCES),
        rangeArb,
        fc.boolean(),
        async (records, from, range, later) => {
          seed(records);
          const query = new URLSearchParams({ from, limit: '5' });
          if (range) {
            query.set('start_date', iso(range.startDate));
            query.set('end_date', iso(range.endDate));
          }
          const first = (await (
            await request(`/user/${USER_ID}/watched?${query}`, { as: USER_ID })
          ).json()) as {
            newer?: number | null;
            nextCursor: string | null;
            older?: number | null;
          };
          if (!range) {
            expect(first).not.toHaveProperty('newer');
            expect(first).not.toHaveProperty('older');
            return;
          }
          const times = records
            .filter((item) => watchSourceOf(item) === from)
            .map((item) => item.watchedAt);
          const after = times.filter((at) => at > range.endDate.getTime());
          const before = times.filter((at) => at < range.startDate.getTime());
          expect(first.newer).toBe(after.length ? Math.min(...after) : null);
          expect(first.older).toBe(before.length ? Math.max(...before) : null);
          if (later && first.nextCursor) {
            query.set('cursor', first.nextCursor);
            const next = await (
              await request(`/user/${USER_ID}/watched?${query}`, {
                as: USER_ID,
              })
            ).json();
            expect(next).not.toHaveProperty('newer');
            expect(next).not.toHaveProperty('older');
          }
        },
      ),
    );
  });
});

/** What a member may read of a watched item (watchedView.ts), plus its source */
const MEMBER_KEYS = new Set([
  'dateUnknown',
  'episodeAirDate',
  'episodeNumber',
  'episodeStillImage',
  'episodeStillPath',
  'episodeTitle',
  'posterImage',
  'posterPath',
  'runtime',
  'seasonNumber',
  'seriesId',
  'slug',
  'source',
  'title',
  'userId',
  'watchedAt',
  'watchProviderLogoImage',
  'watchProviderLogoPath',
  'watchProviderName',
]);

type Row = Readonly<Record<string, unknown>>;

const iso = (date: Date) => date.toISOString();

/** Every member read of watched items: History (filtered or not, ranged or not) and the show's items */
const memberReadArb = fc.oneof(
  fc
    .record({
      from: fc.option(fc.constantFrom(...WATCH_SOURCES), { nil: undefined }),
      range: rangeArb,
    })
    .map(({ from, range }) => {
      const query = new URLSearchParams({ limit: '100' });
      if (from) {
        query.set('from', from);
      }
      if (range) {
        query.set('start_date', iso(range.startDate));
        query.set('end_date', iso(range.endDate));
      }
      return `/user/${USER_ID}/watched?${query}`;
    }),
  fc
    .constantFrom('', '?view=track')
    .map((view) => `/user/${USER_ID}/watched/series/${SHOW}${view}`),
);

const itemsOf = (body: unknown): ReadonlyArray<Row> =>
  Array.isArray(body) ? body : (body as { items: ReadonlyArray<Row> }).items;

describe('history-24: members never see import ids', () => {
  it('any member read holds only the member fields and a source', async () => {
    await fc.assert(
      fc.asyncProperty(historyArb(30), memberReadArb, async (records, path) => {
        seed(records);
        const response = await request(path, { as: OTHER_USER_ID });
        expect(response.status).toBe(200);
        const body = await response.text();
        for (const item of itemsOf(JSON.parse(body))) {
          for (const key of Object.keys(item)) {
            expect(MEMBER_KEYS.has(key)).toBe(true);
          }
        }
        for (const { importId } of records) {
          if (importId) {
            expect(body).not.toContain(importId);
          }
        }
      }),
    );
  });
});

describe('history-23: a member’s view gives the owner’s source', () => {
  /** What the web shows for an item it reads: `toDiaryItem` runs `watchSourceOf` on it */
  const shown = async (as: string) => {
    const response = await request(`/user/${USER_ID}/watched?limit=100`, {
      as,
    });
    const { items } = (await response.json()) as { items: ReadonlyArray<Row> };
    return new Map(
      items.map((item) => [item.episodeNumber, watchSourceOf(item)]),
    );
  };

  it('for every record a validated write can store', async () => {
    await fc.assert(
      fc.asyncProperty(historyArb(30), async (records) => {
        seed(records);
        const own = await shown(USER_ID);
        const theirs = await shown(OTHER_USER_ID);
        for (const stored of records) {
          expect(own.get(stored.episodeNumber)).toBe(watchSourceOf(stored));
          expect(theirs.get(stored.episodeNumber)).toBe(watchSourceOf(stored));
        }
      }),
    );
  });

  it('counterexample: an import id it does not recognise, on a Plex record, reads as Plex to a member only', async () => {
    seed([
      record(1, BASE, {
        importId: 'legacy-import-1',
        watchProviderName: PLEX_PROVIDER_NAME,
      }),
    ]);
    expect(watchSourceOf({ importId: 'legacy-import-1' })).toBeUndefined();
    expect((await shown(USER_ID)).get(1)).toBeUndefined();
    expect((await shown(OTHER_USER_ID)).get(1)).toBe('plex');
  });
});

describe('history-30, -32: every History query parameter is bounded', () => {
  type Param = Readonly<{ name: string; value: string; valid: boolean }>;
  const param = (
    name: string,
    valid: fc.Arbitrary<string>,
    invalid: fc.Arbitrary<string>,
  ): fc.Arbitrary<Param> =>
    fc.oneof(
      valid.map((value) => ({ name, valid: true, value })),
      invalid.map((value) => ({ name, valid: false, value })),
    );
  const paramsArb = fc.tuple(
    fc.option(
      param(
        'limit',
        fc.oneof(
          fc.integer({ max: 999_999, min: -99_999 }).map(String),
          fc.constantFrom('', 'abc'),
        ),
        fc.integer({ max: 9_999_999, min: 1_000_000 }).map(String),
      ),
      { nil: undefined },
    ),
    fc.option(
      param(
        'sort_direction',
        fc.constantFrom('asc', 'desc'),
        fc.constantFrom('ASC', 'up', 'sideways', ''),
      ),
      { nil: undefined },
    ),
    fc.option(
      param(
        'from',
        fc.constantFrom(...WATCH_SOURCES),
        fc.constantFrom('netflix', 'Plex', 'everything', ''),
      ),
      { nil: undefined },
    ),
    fc.option(
      param(
        'start_date',
        fc.constant('2024-01-01T00:00:00.000Z'),
        fc.oneof(
          fc.constantFrom('yesterday', 'not-a-date'),
          fc.constant(`2024-01-01T00:00:00.000Z${' '.repeat(30)}`),
        ),
      ),
      { nil: undefined },
    ),
    fc.option(param('cursor', fc.constant(''), fc.constant('x'.repeat(2049))), {
      nil: undefined,
    }),
  );

  it('a request with any value out of bounds is a 400; within bounds, at most min(limit, 100) items', async () => {
    seed(
      Array.from({ length: 120 }, (_, index) =>
        record(index + 1, BASE + index * 60_000, { source: 'here' }),
      ),
    );
    await fc.assert(
      fc.asyncProperty(paramsArb, async (params) => {
        const present = params.filter((each): each is Param => !!each);
        const query = new URLSearchParams(
          present.map(({ name, value }) => [name, value]),
        );
        const response = await request(`/user/${USER_ID}/watched?${query}`, {
          as: USER_ID,
        });
        if (present.some((each) => !each.valid)) {
          expect(response.status).toBe(400);
          return;
        }
        expect(response.status).toBe(200);
        const { items } = (await response.json()) as {
          items: ReadonlyArray<Row>;
        };
        const limit = present.find((each) => each.name === 'limit')?.value;
        const parsed = limit ? Number.parseInt(limit, 10) : Number.NaN;
        const max = Number.isNaN(parsed)
          ? 20
          : Math.min(Math.max(parsed, 1), 100);
        // all 120 are marked here, from 2024-01-01 on: a page is full unless another source is asked for
        const from = present.find((each) => each.name === 'from')?.value;
        expect(items.length).toBe(from && from !== 'here' ? 0 : max);
      }),
      { numRuns: 120 },
    );
  });
});

describe('history-31: the filtered diary and its total', () => {
  it('counterexample: the total counts an undated regular episode, the rows a dated special', async () => {
    const {
      gsi2pk: _,
      gsi2sk: __,
      ...undated
    } = {
      ...record(1, BASE, { source: 'plex' }),
      dateUnknown: true,
    };
    seed([
      undated,
      {
        ...record(2, BASE + DAY, { source: 'plex' }),
        gsi1sk: 'S000#E002',
        seasonNumber: 0,
        sk: `SERIES#${SHOW}#S000#E002`,
      },
    ]);
    const counts = (await (
      await request(`/user/${USER_ID}/watched/sources`, { as: USER_ID })
    ).json()) as { sources: Record<WatchSource, number> };
    const page = (await (
      await request(`/user/${USER_ID}/watched?from=plex&limit=100`, {
        as: USER_ID,
      })
    ).json()) as { items: ReadonlyArray<Row> };
    // "1 episode" over a diary whose one row is the special, not that episode
    expect(counts.sources.plex).toBe(1);
    expect(page.items.map((item) => item.seasonNumber)).toEqual([0]);
  });
});
