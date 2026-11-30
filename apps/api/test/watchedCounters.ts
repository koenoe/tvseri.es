import { marshall } from '@aws-sdk/util-dynamodb';
import { WATCH_SOURCES, watchSourceOf } from '@tvseri.es/schemas';
import type { DynamoDBRecord } from 'aws-lambda';
import fc from 'fast-check';

import {
  episodeIndexSk,
  episodeSk,
  historyIndexPk,
  seriesIndexPk,
  watchedPk,
} from '@/lib/db/watched/keys';

/**
 * Generated Watched rows and the stream records their writes give, for the
 * counter properties (watchedCounters.property.test.ts,
 * profileCounters.property.test.ts)
 */

export type Row = Readonly<Record<string, unknown>> &
  Readonly<{
    pk: string;
    sk: string;
    userId: string;
    seriesId: number;
    seasonNumber: number;
    episodeNumber: number;
    watchedAt: number;
    runtime?: number;
    dateUnknown?: boolean;
    source?: string;
    importId?: string;
    watchProviderName?: string;
  }>;

const SERIES = [9701, 9702, 9703];

/** What says where a watch came from: stored, an older import/sync id, Plex */
const sourceFields = fc.record(
  {
    importId: fc.oneof(
      fc.uuid(),
      fc.uuid().map((id) => `netflix-sync:${id}`),
      fc.uuid().map((id) => `bbc-sync:${id}`),
      fc.constant('legacy-import'),
    ),
    source: fc.constantFrom(...WATCH_SOURCES, 'bogus'),
    watchProviderName: fc.constantFrom('Plex', 'Netflix'),
  },
  { requiredKeys: [] },
);

/**
 * An episode a user can have: specials (season 0), regular seasons, and
 * seasons numbered by year
 */
export const episodeRef = fc.record({
  episodeNumber: fc.integer({ max: 12, min: 1 }),
  seasonNumber: fc.oneof(
    { arbitrary: fc.integer({ max: 3, min: 0 }), weight: 6 },
    { arbitrary: fc.constantFrom(2023, 2024), weight: 1 },
  ),
  seriesId: fc.constantFrom(...SERIES),
});

export const watchFields = fc.record({
  dateUnknown: fc.boolean(),
  runtime: fc.option(fc.integer({ max: 70, min: 0 }), { nil: undefined }),
  sources: sourceFields,
  watchedAt: fc.integer({ max: 1_800_000_000_000, min: 1_500_000_000_000 }),
});

export type Ref = Readonly<{
  seriesId: number;
  seasonNumber: number;
  episodeNumber: number;
}>;
export type Fields = Readonly<{
  dateUnknown: boolean;
  runtime: number | undefined;
  sources: Readonly<Record<string, string>>;
  watchedAt: number;
}>;

/** A watch to seed: which episode, and its fields */
export type Watch = Readonly<{ ref: Ref; fields: Fields }>;

const withoutUndefined = <T extends Record<string, unknown>>(value: T) =>
  Object.fromEntries(
    Object.entries(value).filter(([, field]) => field !== undefined),
  ) as T;

/** A Watched item as the API stores it */
export const watchedRow = (userId: string, ref: Ref, fields: Fields): Row =>
  withoutUndefined({
    ...fields.sources,
    dateUnknown: fields.dateUnknown || undefined,
    episodeNumber: ref.episodeNumber,
    gsi1pk: seriesIndexPk(userId, ref.seriesId),
    gsi1sk: episodeIndexSk(ref.seasonNumber, ref.episodeNumber),
    ...(!fields.dateUnknown && {
      gsi2pk: historyIndexPk(userId),
      gsi2sk: fields.watchedAt,
    }),
    pk: watchedPk(userId),
    runtime: fields.runtime,
    seasonNumber: ref.seasonNumber,
    seriesId: ref.seriesId,
    sk: episodeSk(ref.seriesId, ref.seasonNumber, ref.episodeNumber),
    userId,
    watchedAt: fields.watchedAt,
  });

/** The record DynamoDB emits for an item going from `before` to `after` */
export const recordOf = (
  before: Row | undefined,
  after: Row | undefined,
): DynamoDBRecord => ({
  dynamodb: {
    ...(after && { NewImage: marshall(after) as never }),
    ...(before && { OldImage: marshall(before) as never }),
  },
  eventName: before ? (after ? 'MODIFY' : 'REMOVE') : 'INSERT',
});

/** The counters' true values, from the rows themselves (regular episodes) */
export const truthOf = (rows: Iterable<Row>) => {
  const sources: Record<string, number> = Object.fromEntries(
    [...WATCH_SOURCES, 'none'].map((bucket) => [bucket, 0]),
  );
  let count = 0;
  let runtime = 0;
  for (const row of rows) {
    if (row.seasonNumber <= 0) continue;
    count += 1;
    runtime += row.runtime || 0;
    sources[watchSourceOf(row) ?? 'none']! += 1;
  }
  return { count, runtime, sources };
};
