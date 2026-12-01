import { BatchWriteItemCommand, QueryCommand } from '@aws-sdk/client-dynamodb';
import {
  CONNECTION_SERVICES,
  syncTagPrefix,
  WATCH_SOURCES,
  type WatchSource,
  watchSourceOf,
} from '@tvseri.es/schemas';
import fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';

import { db } from '../../../../test/db';
import { batchWrite } from '../batch';
import {
  deleteWatchedItems,
  getAllWatchedForTvSeries,
  getMarksByProvider,
  getWatchedCount,
  getWatchedForSeason,
  getWatchedFrom,
  putWatchedItems,
  type WatchedPut,
} from '.';
import {
  EPISODE_SK,
  episodeIndexSk,
  episodeSk,
  historyIndexPk,
  seasonIndexPrefix,
  seriesIndexPk,
  seriesSkPrefix,
  watchedPk,
} from './keys';

fc.configureGlobal({ numRuns: 200, seed: 20261130 });

const USER = 'user-1';
const season = fc.integer({ max: 999, min: 0 });
const episode = fc.integer({ max: 9999, min: 0 });
const seriesId = fc.integer({ max: 10_000_000, min: 1 });

describe('the Watched key formats (marking-2)', () => {
  it('an episode sort key parses back to its show, season and episode', () => {
    fc.assert(
      fc.property(seriesId, season, episode, (id, s, e) => {
        expect(
          EPISODE_SK.exec(episodeSk(id, s, e))
            ?.slice(1, 4)
            .map(Number),
        ).toEqual([id, s, e]);
      }),
    );
  });

  it("one show's prefix never takes in another's, nor one season's another's", () => {
    // ids and seasons that share leading digits (1 and 10, 100 and 1000:
    // a Plex scrobble has written a four-digit season)
    const pair = (max: number) =>
      fc.oneof(
        fc.tuple(fc.integer({ max, min: 0 }), fc.integer({ max, min: 0 })),
        fc
          .tuple(fc.integer({ max: Math.floor(max / 10), min: 0 }), fc.nat(9))
          .map(([a, digit]) => [a, a * 10 + digit] as const),
      );
    fc.assert(
      fc.property(pair(999_999), pair(9999), episode, ([a, b], [s, t], e) => {
        if (a > 0 && b > 0) {
          expect(seriesSkPrefix(b).startsWith(seriesSkPrefix(a))).toBe(a === b);
          expect(episodeSk(b, 1, 1).startsWith(seriesSkPrefix(a))).toBe(
            a === b,
          );
        }
        expect(episodeIndexSk(t, e).startsWith(seasonIndexPrefix(s))).toBe(
          s === t,
        );
      }),
    );
  });

  it('sorts by season then episode below episode 1000, and not past it', () => {
    const ref = fc.record({ e: fc.integer({ max: 999, min: 0 }), s: season });
    fc.assert(
      fc.property(ref, ref, (a, b) => {
        const x = episodeIndexSk(a.s, a.e);
        const y = episodeIndexSk(b.s, b.e);
        const lexical = x < y ? -1 : x > y ? 1 : 0;
        expect(lexical).toBe(Math.sign(a.s - b.s || a.e - b.e));
      }),
    );
    // the documented edge: four-digit episodes sort as text
    expect(episodeIndexSk(1, 1000) < episodeIndexSk(1, 101)).toBe(true);
  });
});

const put = (
  seasonNumber: number,
  episodeNumber: number,
  extra: Partial<WatchedPut> = {},
): WatchedPut => ({
  episode: {
    airDate: '2020-01-01',
    episodeNumber,
    runtime: 30,
    seasonNumber,
    stillPath: null,
    title: 'E',
  },
  source: 'here',
  tvSeries: { id: 42, posterPath: '/p.jpg', slug: 'show', title: 'Show' },
  userId: USER,
  watchedAt: Date.UTC(2025, 0, 1),
  ...extra,
});

// The keys pad to three digits, so a stored E1000 sorts before E101: the
// readers order by the numbers, not the keys (stored keys stay as they are)
describe('one show’s episodes, in episode order past three digits', () => {
  it('newest first for the show, first to last for a season', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uniqueArray(
          fc.tuple(
            fc.integer({ max: 1200, min: 1 }),
            fc.integer({ max: 1500, min: 1 }),
          ),
          { maxLength: 30, minLength: 1, selector: ([s, e]) => `${s}:${e}` },
        ),
        async (episodes) => {
          db.reset();
          await putWatchedItems(episodes.map(([s, e]) => put(s, e)));
          const code = (item: {
            seasonNumber: number;
            episodeNumber: number;
          }) => [item.seasonNumber, item.episodeNumber];
          const byNumber = [...episodes].sort(
            ([s1, e1], [s2, e2]) => s1 - s2 || e1 - e2,
          );
          const show = await getAllWatchedForTvSeries({
            tvSeriesId: 42,
            userId: USER,
          });
          expect(show.map(code)).toEqual([...byNumber].reverse());
          const [firstSeason] = byNumber[0] ?? [1];
          const season = await getWatchedForSeason({
            seasonNumber: firstSeason,
            tvSeriesId: 42,
            userId: USER,
          });
          expect(season.map(code)).toEqual(
            byNumber.filter(([s]) => s === firstSeason),
          );
        },
      ),
      { numRuns: 60 },
    );
  });
});

describe('putWatchedItems (marking-14, marking-15)', () => {
  it('writes one item per episode, the first of each, and gsi2 keys only for a dated one', async () => {
    const mark = fc.record({
      dateUnknown: fc.boolean(),
      episodeNumber: fc.integer({ max: 4, min: 1 }),
      seasonNumber: fc.integer({ max: 2, min: 0 }),
      watchedAt: fc.integer({ max: 2_000_000_000_000, min: 946_684_800_000 }),
    });
    await fc.assert(
      fc.asyncProperty(fc.array(mark, { maxLength: 60 }), async (marks) => {
        db.reset();
        const written = await putWatchedItems(
          marks.map((each) =>
            put(each.seasonNumber, each.episodeNumber, {
              ...(each.dateUnknown ? { dateUnknown: true as const } : {}),
              watchedAt: each.watchedAt,
            }),
          ),
        );
        const firsts = new Map<string, (typeof marks)[number]>();
        for (const each of marks) {
          const key = `${each.seasonNumber}:${each.episodeNumber}`;
          if (!firsts.has(key)) firsts.set(key, each);
        }
        expect(
          written.map((item) => `${item.seasonNumber}:${item.episodeNumber}`),
        ).toEqual([...firsts.keys()]);
        const stored = db.dump('Watched');
        expect(stored).toHaveLength(firsts.size);
        for (const item of stored) {
          const first = firsts.get(
            `${item.seasonNumber}:${item.episodeNumber}`,
          )!;
          expect(item.watchedAt).toBe(first.watchedAt);
          expect(item.pk).toBe(watchedPk(USER));
          expect(item.gsi1pk).toBe(seriesIndexPk(USER, 42));
          expect('gsi2pk' in item).toBe(!first.dateUnknown);
          expect('gsi2sk' in item).toBe(!first.dateUnknown);
        }
        await deleteWatchedItems(
          [...marks, ...marks].map((each) => ({
            ...each,
            seriesId: 42,
            userId: USER,
          })),
        );
        expect(db.dump('Watched')).toEqual([]);
      }),
      { numRuns: 60 },
    );
  });
});

describe('batchWrite (marking-14)', () => {
  it('retries unprocessed requests until all are applied, or throws: never drops one', async () => {
    const NO_WAIT = {
      baseDelayMs: 0,
      jitter: false,
      maxAttempts: 4,
      maxDelayMs: 0,
    };
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ max: 60, min: 1 }),
        fc.array(fc.integer({ max: 10, min: 0 }), { maxLength: 6 }),
        async (count, unprocessedPerAttempt) => {
          db.reset();
          const send = db.send.bind(db);
          const attempts = new Map<string, number>();
          const spy = vi
            .spyOn(db, 'send')
            .mockImplementation(async (command) => {
              if (!(command instanceof BatchWriteItemCommand)) {
                return send(command);
              }
              const requests = command.input.RequestItems!.Watched!;
              // the batch of 25 these requests belong to (its tail comes back)
              const first = Math.min(
                ...requests.map((request) =>
                  Number(
                    String(request.PutRequest?.Item?.sk?.S).split('#E')[1],
                  ),
                ),
              );
              const batch = String(Math.floor((first - 1) / 25));
              const attempt = attempts.get(batch) ?? 0;
              attempts.set(batch, attempt + 1);
              // DynamoDB applies some and hands the rest back
              const back = Math.min(
                requests.length,
                unprocessedPerAttempt[attempt] ?? 0,
              );
              const applied = requests.slice(0, requests.length - back);
              await send(
                new BatchWriteItemCommand({
                  RequestItems: { Watched: applied },
                }),
              );
              return {
                UnprocessedItems:
                  back > 0 ? { Watched: requests.slice(-back) } : {},
              };
            });
          try {
            const requests = Array.from({ length: count }, (_, i) => ({
              PutRequest: {
                Item: {
                  pk: { S: watchedPk(USER) },
                  sk: { S: episodeSk(42, 1, i + 1) },
                },
              },
            }));
            const outcome = await batchWrite('Watched', requests, NO_WAIT).then(
              () => 'ok',
              () => 'threw',
            );
            // a batch still retrying when another one threw finishes first:
            // each batch sends until a send comes back whole, or gives up
            const tries = unprocessedPerAttempt
              .slice(0, NO_WAIT.maxAttempts)
              .indexOf(0);
            const perBatch =
              tries === -1
                ? Math.min(
                    NO_WAIT.maxAttempts,
                    unprocessedPerAttempt.length + 1,
                  )
                : tries + 1;
            const sends = Math.ceil(count / 25) * perBatch;
            for (
              let turn = 0;
              turn < 1000 && spy.mock.calls.length < sends;
              turn += 1
            ) {
              await new Promise((resolve) => setTimeout(resolve, 0));
            }
            await new Promise((resolve) => setTimeout(resolve, 0));
            expect(spy.mock.calls.length).toBe(sends);
            // a batch gives up only with requests left after every attempt
            const gaveUp =
              unprocessedPerAttempt
                .slice(0, NO_WAIT.maxAttempts)
                .filter((back) => back > 0).length === NO_WAIT.maxAttempts;
            expect(outcome).toBe(gaveUp ? 'threw' : 'ok');
            if (outcome === 'ok') {
              expect(db.dump('Watched')).toHaveLength(count);
            }
          } finally {
            spy.mockRestore();
          }
        },
      ),
      { numRuns: 80 },
    );
  });
});

/** An item as a write stored it at some point in History sources' life */
const stored = fc.record(
  {
    importId: fc.oneof(
      fc.uuid({ version: 4 }),
      fc
        .tuple(fc.constantFrom(...CONNECTION_SERVICES), fc.uuid({ version: 4 }))
        .map(([service, id]) => `${syncTagPrefix(service)}${id}`),
    ),
    source: fc.constantFrom(...WATCH_SOURCES),
    watchProviderName: fc.constantFrom('Plex', 'Netflix', null),
  },
  { requiredKeys: [] },
);

const historyRows = (
  items: ReadonlyArray<Readonly<Record<string, unknown>>>,
  base: number,
) =>
  items.map((fields, index) => ({
    ...fields,
    episodeNumber: (index % 900) + 1,
    gsi1pk: seriesIndexPk(USER, 42),
    gsi1sk: episodeIndexSk(1 + Math.floor(index / 900), (index % 900) + 1),
    gsi2pk: historyIndexPk(USER),
    // a few share a moment, as a bulk mark does
    gsi2sk: base + Math.floor(index / 2) * 1000,
    pk: watchedPk(USER),
    seasonNumber: 1 + Math.floor(index / 900),
    seriesId: 42,
    sk: episodeSk(42, 1 + Math.floor(index / 900), (index % 900) + 1),
    userId: USER,
    watchedAt: base + Math.floor(index / 2) * 1000,
  }));

describe('History by source (marking-17, marking-42)', () => {
  it("a source's pages hold exactly the items watchSourceOf gives it, none twice, none skipped", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.oneof(
          { arbitrary: fc.array(stored, { maxLength: 40 }), weight: 4 },
          // past one Query's page of 250 items
          {
            arbitrary: fc.array(stored, { maxLength: 320, minLength: 260 }),
            weight: 1,
          },
        ),
        fc.constantFrom<WatchSource>(...WATCH_SOURCES),
        fc.integer({ max: 12, min: 1 }),
        fc.constantFrom('asc' as const, 'desc' as const),
        async (items, from, limit, sortDirection) => {
          db.reset();
          const rows = historyRows(items, Date.UTC(2025, 0, 1));
          db.seed('Watched', rows);
          const expected = rows
            .filter(
              (row) =>
                watchSourceOf(row as Parameters<typeof watchSourceOf>[0]) ===
                from,
            )
            .map((row) => row.sk);
          const seen: string[] = [];
          let cursor: string | null = null;
          for (let page = 0; page < 400; page += 1) {
            const result = await getWatchedFrom({
              from,
              options: { cursor, limit, sortDirection },
              userId: USER,
            });
            expect(result.items.length).toBeLessThanOrEqual(limit);
            seen.push(
              ...result.items.map((item) =>
                episodeSk(42, item.seasonNumber, item.episodeNumber),
              ),
            );
            cursor = result.nextCursor;
            if (!cursor) break;
          }
          expect(seen).toHaveLength(new Set(seen).size);
          expect([...seen].sort()).toEqual([...expected].sort());
        },
      ),
      { numRuns: 60 },
    );
  });

  it('the Plex week reads past a day of hand marks', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ max: 260, min: 90 }),
        fc.integer({ max: 6, min: 1 }),
        async (hand, plex) => {
          db.reset();
          const now = Date.now();
          const older = historyRows(
            Array.from({ length: plex }, () => ({ watchProviderName: 'Plex' })),
            now - 3 * 86_400_000,
          );
          const newer = historyRows(
            Array.from({ length: hand + plex }, () => ({
              watchProviderName: null,
            })),
            now - 86_400_000,
          ).slice(plex);
          db.seed('Watched', [...older, ...newer]);
          const { week } = await getMarksByProvider({
            providerName: 'Plex',
            userId: USER,
          });
          expect(week).toHaveLength(plex);
        },
      ),
      { numRuns: 15 },
    );
  });
});

const DAY = 86_400_000;

/** History rows after `skip` others, so their keys don't collide (dated a few seconds on from `base`) */
const rowsAfter = (
  skip: number,
  items: ReadonlyArray<Readonly<Record<string, unknown>>>,
  base: number,
) =>
  historyRows(
    [...Array.from({ length: skip }, () => ({})), ...items],
    base,
  ).slice(skip);

const fromProvider = (count: number) =>
  Array.from({ length: count }, () => ({ watchProviderName: 'Apple TV+' }));
const byHand = (count: number) =>
  Array.from({ length: count }, () => ({ watchProviderName: null }));

describe("a service's recent marks (marking-47)", () => {
  it('recent reaches back past a quiet week, past pages of other marks', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ max: 400, min: 100 }),
        fc.integer({ max: 12, min: 1 }),
        async (hand, synced) => {
          db.reset();
          const now = Date.now();
          db.seed('Watched', [
            ...rowsAfter(0, fromProvider(synced), now - 90 * DAY),
            ...rowsAfter(synced, byHand(hand), now - 20 * DAY),
          ]);
          const { recent, week } = await getMarksByProvider({
            providerName: 'Apple TV+',
            userId: USER,
          });
          expect(recent).toHaveLength(Math.min(synced, 5));
          expect(recent.every((mark) => mark.watchedAt < now - 80 * DAY)).toBe(
            true,
          );
          expect(week).toEqual([]);
        },
      ),
      { numRuns: 15 },
    );
  });

  it('week holds only the last 8 days while recent fills from older marks', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ max: 4, min: 0 }),
        fc.integer({ max: 300, min: 100 }),
        async (thisWeek, hand) => {
          db.reset();
          const now = Date.now();
          db.seed('Watched', [
            ...rowsAfter(0, fromProvider(10), now - 90 * DAY),
            ...rowsAfter(10, byHand(hand), now - 20 * DAY),
            ...rowsAfter(10 + hand, fromProvider(thisWeek), now - 2 * DAY),
          ]);
          const { recent, week } = await getMarksByProvider({
            providerName: 'Apple TV+',
            userId: USER,
          });
          expect(week).toHaveLength(thisWeek);
          expect(week.every((mark) => mark.watchedAt > now - 3 * DAY)).toBe(
            true,
          );
          expect(recent).toHaveLength(5);
          expect(recent.slice(0, thisWeek)).toEqual(week);
          expect(
            recent
              .slice(thisWeek)
              .every((mark) => mark.watchedAt < now - 80 * DAY),
          ).toBe(true);
        },
      ),
      { numRuns: 10 },
    );
  });

  it('reads at most 2,000 marks (20 pages) looking for them', async () => {
    db.reset();
    const now = Date.now();
    db.seed('Watched', [
      ...rowsAfter(0, fromProvider(3), now - 90 * DAY),
      ...rowsAfter(3, byHand(2100), now - 20 * DAY),
    ]);
    const send = db.send.bind(db);
    let queries = 0;
    const spy = vi.spyOn(db, 'send').mockImplementation((command) => {
      if (command instanceof QueryCommand) {
        queries += 1;
      }
      return send(command);
    });
    try {
      const { recent } = await getMarksByProvider({
        providerName: 'Apple TV+',
        userId: USER,
      });
      expect(recent).toEqual([]);
      expect(queries).toBe(20);
    } finally {
      spy.mockRestore();
    }
  });
});

describe('getWatchedCount (marking-41)', () => {
  it('counts regular episodes only, on every page', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.record({ season: fc.integer({ max: 3, min: 0 }) }), {
          maxLength: 30,
        }),
        fc.integer({ max: 7, min: 1 }),
        async (marks, pageSize) => {
          db.reset();
          db.seed(
            'Watched',
            marks.map((mark, index) => ({
              episodeNumber: index + 1,
              pk: watchedPk(USER),
              seasonNumber: mark.season,
              seriesId: 42,
              sk: episodeSk(42, mark.season, index + 1),
              userId: USER,
              watchedAt: 1,
            })),
          );
          // a COUNT page holds at most 1 MB: read a few items a page
          const send = db.send.bind(db);
          const spy = vi.spyOn(db, 'send').mockImplementation((command) => {
            if (command instanceof QueryCommand) {
              return send(
                new QueryCommand({ ...command.input, Limit: pageSize }),
              );
            }
            return send(command);
          });
          try {
            expect(await getWatchedCount({ userId: USER })).toBe(
              marks.filter((mark) => mark.season > 0).length,
            );
          } finally {
            spy.mockRestore();
          }
        },
      ),
      { numRuns: 60 },
    );
  });
});
