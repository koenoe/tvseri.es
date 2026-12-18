import { type AttributeValue, QueryCommand } from '@aws-sdk/client-dynamodb';
import { marshall, unmarshall } from '@aws-sdk/util-dynamodb';
import { titleKey } from '@tvseri.es/import';
import {
  CONNECTION_SERVICES,
  episodeCode,
  isServiceSource,
  type PaginationOptions,
  PLEX_PROVIDER_NAME,
  type RecentScrobble,
  serviceOfSource,
  syncTagPrefix,
  WATCH_SOURCES,
  type WatchedItem,
  type WatchProvider,
  type WatchSource,
  type WatchSourceCounts,
  type WatchSourceFields,
  type WatchSourceFilter,
  watchSourceOf,
} from '@tvseri.es/schemas';
import {
  buildLogoImageUrl,
  buildPosterImageUrl,
  buildStillImageUrl,
  createLimiter,
} from '@tvseri.es/utils';
import { Resource } from 'sst';
import { batchWrite } from '../batch';
import client from '../client';
import { countQuery } from '../count';
import { decodeCursor, encodeCursor } from '../cursor';
import { type QueryInput, queryAll, queryPages } from '../query';
import {
  EPISODE_SK,
  episodeIndexSk,
  episodeSk,
  historyIndexPk,
  seasonIndexPrefix,
  seriesIndexPk,
  seriesSkPrefix,
  seriesSkRange,
  WATCHED_SK_PREFIX,
  watchedPk,
} from './keys';

const BASE_QUERY_CONCURRENCY = 10;

const KEY_ATTRIBUTES: ReadonlySet<string> = new Set([
  'gsi1pk',
  'gsi1sk',
  'gsi2pk',
  'gsi2sk',
  'pk',
  'sk',
]);

/**
 * Table/index keys are storage details, not part of the WatchedItem contract;
 * every read that returns watched items in a response goes through this.
 */
const toWatchedItemResponse = <T extends Partial<WatchedItem>>(item: T): T =>
  Object.fromEntries(
    Object.entries(item).filter(([key]) => !KEY_ATTRIBUTES.has(key)),
  ) as T;

/**
 * The fields progress UI reads (`?view=progress`); dateUnknown is only present
 * when true.
 */
export const PROGRESS_ATTRIBUTES = [
  'dateUnknown',
  'episodeNumber',
  'runtime',
  'seasonNumber',
  'watchedAt',
] as const satisfies ReadonlyArray<keyof WatchedItem>;

/** Attribute name placeholders, so reserved words are never an issue. */
const projection = (attributes: ReadonlyArray<keyof WatchedItem>) => ({
  ExpressionAttributeNames: Object.fromEntries(
    attributes.map((attribute, index) => [`#p${index}`, attribute]),
  ),
  ProjectionExpression: attributes.map((_, index) => `#p${index}`).join(', '),
});

/**
 * When an episode was watched: a date, or "I don't remember" (`dateUnknown`,
 * with `watchedAt` holding when it was marked).
 */
export type WatchedWhen = Readonly<{
  watchedAt: number;
  dateUnknown?: true;
}>;

const createWatchedItem = ({
  dateUnknown,
  episode,
  importId,
  source,
  tvSeries,
  userId,
  watchProvider,
  watchedAt,
}: WatchedPut): WatchedItem => ({
  ...(dateUnknown && { dateUnknown }),
  ...(importId && { importId }),
  ...(source && { source }),
  episodeAirDate: episode.airDate,
  episodeNumber: episode.episodeNumber,
  episodeStillPath: episode.stillPath,
  episodeTitle: episode.title,
  posterPath: tvSeries.posterPath,
  runtime: episode.runtime,
  seasonNumber: episode.seasonNumber,
  seriesId: tvSeries.id,
  slug: tvSeries.slug,
  title: tvSeries.title,
  userId,
  watchedAt,
  watchProviderId: watchProvider?.id ?? null,
  watchProviderLogoPath: watchProvider?.logoPath ?? null,
  watchProviderName: watchProvider?.name ?? null,
});

/**
 * An undated item ("I don't remember") gets no gsi2 keys, so it's left out of
 * gsi2: history, date ranges and year stats never see it, while the base table
 * and gsi1 (progress, counts) do.
 */
const toWatchedRecord = (item: WatchedItem) =>
  marshall({
    gsi1pk: seriesIndexPk(item.userId, item.seriesId),
    gsi1sk: episodeIndexSk(item.seasonNumber, item.episodeNumber),
    ...(!item.dateUnknown && {
      gsi2pk: historyIndexPk(item.userId),
      gsi2sk: item.watchedAt,
    }),
    pk: watchedPk(item.userId),
    sk: episodeSk(item.seriesId, item.seasonNumber, item.episodeNumber),
    ...item,
  });

/** The image URLs normalizeWatchedItem adds */
type WatchedItemImages = Pick<
  WatchedItem,
  'episodeStillImage' | 'posterImage' | 'watchProviderLogoImage'
>;

type ReadWatchedItem<K extends keyof WatchedItem> = Pick<WatchedItem, K> &
  WatchedItemImages;

type WatchedPage<K extends keyof WatchedItem> = Readonly<{
  items: ReadWatchedItem<K>[];
  nextCursor: string | null;
}>;

const normalizeWatchedItem = <T extends Partial<WatchedItem>>(
  item: T,
): T & WatchedItemImages => ({
  ...toWatchedItemResponse(item),
  episodeStillImage: item.episodeStillPath
    ? buildStillImageUrl(item.episodeStillPath)
    : undefined,
  posterImage: item.posterPath
    ? buildPosterImageUrl(item.posterPath)
    : undefined,
  watchProviderLogoImage: item.watchProviderLogoPath
    ? buildLogoImageUrl(item.watchProviderLogoPath)
    : undefined,
});

/**
 * What a watched row shows of its show, episode and service, as TMDB had
 * them. The lists and rollups read none of these, and the counters only the
 * source an older row's service name implies (`watchSourceOf`): the watched
 * stream re-places no show for a write that changed only these and not that
 * source (`changedOnlyDisplay`), and only clears the member's stats.
 */
const DISPLAY_FIELDS: ReadonlySet<string> = new Set([
  'episodeAirDate',
  'episodeStillPath',
  'episodeTitle',
  'posterPath',
  'slug',
  'title',
  'watchProviderLogoPath',
  'watchProviderName',
]);

const withoutDisplay = (item: Readonly<Record<string, unknown>>) =>
  JSON.stringify(
    Object.entries(item)
      .filter(([key]) => !DISPLAY_FIELDS.has(key))
      .sort(([a], [b]) => a.localeCompare(b)),
  );

/** True when `after` differs from `before` in what it shows alone */
export const changedOnlyDisplay = (
  before: Readonly<WatchSourceFields & Record<string, unknown>>,
  after: Readonly<WatchSourceFields & Record<string, unknown>>,
) =>
  [...DISPLAY_FIELDS].some((key) => before[key] !== after[key]) &&
  withoutDisplay(before) === withoutDisplay(after) &&
  watchSourceOf(before) === watchSourceOf(after);

/**
 * What a watched row copies from TMDB's show: built by the API from its own
 * read of the show (`showsForWrite`), never from a client's body
 */
export type StoredSeries = Readonly<{
  id: number;
  posterPath: string;
  slug: string;
  title: string;
}>;

/**
 * What a watched row copies from TMDB's episode (blank text for one TMDB no
 * longer lists: lib/watchLog), never from a client's body
 */
export type StoredEpisode = Readonly<{
  airDate: string;
  episodeNumber: number;
  runtime: number;
  seasonNumber: number;
  stillPath: string | null;
  title: string;
}>;

export type WatchedPut = WatchedWhen &
  Readonly<{
    episode: StoredEpisode;
    importId?: string;
    /** Where it came from; undefined only when a restore can't say */
    source: WatchSource | undefined;
    tvSeries: StoredSeries;
    userId: string;
    watchProvider?: WatchProvider | null;
  }>;

export type WatchedKey = Readonly<{
  episodeNumber: number;
  seasonNumber: number;
  seriesId: number;
  userId: string;
}>;

const itemKey = (key: WatchedKey) => ({
  pk: watchedPk(key.userId),
  sk: episodeSk(key.seriesId, key.seasonNumber, key.episodeNumber),
});

// A batch write refuses two requests for one key: the first of each stays
const uniqueByKey = <T>(
  items: ReadonlyArray<T>,
  keyOf: (item: T) => WatchedKey,
) => {
  const seen = new Set<string>();
  return items.filter((item) => {
    const { pk, sk } = itemKey(keyOf(item));
    const composite = `${pk}#${sk}`;
    if (seen.has(composite)) {
      return false;
    }
    seen.add(composite);
    return true;
  });
};

/**
 * Writes the episodes' watched items (an episode twice in `items` once) and
 * returns them as written
 */
export const putWatchedItems = async (items: ReadonlyArray<WatchedPut>) => {
  const watchedItems = uniqueByKey(items, (item) => ({
    episodeNumber: item.episode.episodeNumber,
    seasonNumber: item.episode.seasonNumber,
    seriesId: item.tvSeries.id,
    userId: item.userId,
  })).map(createWatchedItem);

  await batchWrite(
    Resource.Watched.name,
    watchedItems.map((item) => ({
      PutRequest: { Item: toWatchedRecord(item) },
    })),
  );

  return watchedItems;
};

/** Deletes the episodes' watched items (a key twice in `keys` once) */
export const deleteWatchedItems = async (keys: ReadonlyArray<WatchedKey>) => {
  await batchWrite(
    Resource.Watched.name,
    uniqueByKey(keys, (key) => key).map((key) => ({
      DeleteRequest: { Key: marshall(itemKey(key)) },
    })),
  );
};

type SeriesInput = Readonly<{
  userId: string;
  tvSeriesId: number | string;
}>;

/**
 * Only these attributes are read (ProjectionExpression); the items then only
 * hold them. Leave out for full items.
 */
type AttributesOption<K extends keyof WatchedItem> = Readonly<{
  attributes?: ReadonlyArray<K>;
}>;

// A series' episodes are on gsi1 under `USER#<userId>#SERIES#<seriesId>`,
// sorted by `S<season>#E<episode>`. An index can't be read consistently, so
// a read right after a write takes the same range from the base table.
const seriesKeyCondition = (
  input: SeriesInput & Readonly<{ consistent?: boolean }>,
) =>
  input.consistent
    ? {
        ConsistentRead: true,
        ExpressionAttributeValues: marshall({
          ':from': seriesSkRange(input.tvSeriesId, 0).from,
          ':pk': watchedPk(input.userId),
          ':to': seriesSkRange(input.tvSeriesId, 0).to,
        }),
        KeyConditionExpression: 'pk = :pk AND sk BETWEEN :from AND :to',
      }
    : {
        ExpressionAttributeValues: marshall({
          ':pk': seriesIndexPk(input.userId, input.tvSeriesId),
        }),
        IndexName: 'gsi1',
        KeyConditionExpression: 'gsi1pk = :pk',
      };

const toReadWatchedItems = <K extends keyof WatchedItem>(
  items: ReadonlyArray<Record<string, AttributeValue>> | undefined,
): ReadWatchedItem<K>[] =>
  items?.map((item) =>
    normalizeWatchedItem(unmarshall(item) as Pick<WatchedItem, K>),
  ) ?? [];

const readAllPages = async <K extends keyof WatchedItem>(
  input: QueryInput,
): Promise<ReadWatchedItem<K>[]> => {
  const allItems: ReadWatchedItem<K>[] = [];
  for await (const page of queryPages(input)) {
    allItems.push(...toReadWatchedItems<K>(page.Items));
  }
  return allItems;
};

type EpisodeCode = Readonly<{ seasonNumber: number; episodeNumber: number }>;

const EPISODE_CODE = ['seasonNumber', 'episodeNumber'] as const;

/**
 * One show's items by season, then episode, by their numbers: the keys pad
 * to three digits, so key order puts a stored E1000 before E101 (and S1000
 * before S101). The numbers are read for the sort even when `attributes`
 * leaves them out, and dropped again.
 */
const inEpisodeOrder = async <T extends object>(
  attributes: ReadonlyArray<keyof WatchedItem> | undefined,
  read: (
    attributes: ReadonlyArray<keyof WatchedItem> | undefined,
  ) => Promise<ReadonlyArray<T>>,
  direction: 'asc' | 'desc',
): Promise<T[]> => {
  const missing = attributes
    ? EPISODE_CODE.filter((name) => !attributes.includes(name))
    : [];
  const items = await read(attributes && [...attributes, ...missing]);
  const sign = direction === 'asc' ? 1 : -1;
  const code = (item: T) => item as unknown as Partial<EpisodeCode>;
  return [...items]
    .sort(
      (a, b) =>
        sign *
        ((code(a).seasonNumber ?? 0) - (code(b).seasonNumber ?? 0) ||
          (code(a).episodeNumber ?? 0) - (code(b).episodeNumber ?? 0)),
    )
    .map((item) =>
      missing.length === 0
        ? item
        : (Object.fromEntries(
            Object.entries(item).filter(
              ([name]) => !(missing as ReadonlyArray<string>).includes(name),
            ),
          ) as T),
    );
};

/** One show's watched items, the furthest episode first */
export const getAllWatchedForTvSeries = <
  K extends keyof WatchedItem = keyof WatchedItem,
>(
  input: SeriesInput &
    AttributesOption<K> &
    Readonly<{
      /** Read your own writes (the base table) */ consistent?: boolean;
    }>,
) =>
  inEpisodeOrder(
    input.attributes,
    (attributes) =>
      readAllPages<K>({
        ...seriesKeyCondition(input),
        ...(attributes && projection(attributes)),
        Limit: 1000,
        ScanIndexForward: false,
        TableName: Resource.Watched.name,
      }),
    'desc',
  );

/**
 * How many regular episodes (season 1 and up, so specials never count) of a
 * series a user watched: a base-table COUNT, eventually consistent (the
 * person page; the stream places shows with `getSeriesWatchSummary`, which
 * reads consistently).
 */
export const getWatchedCountForTvSeries = async (input: SeriesInput) => {
  return countQuery({
    ExpressionAttributeValues: marshall({
      ':from': seriesSkRange(input.tvSeriesId, 1).from,
      ':pk': watchedPk(input.userId),
      ':to': seriesSkRange(input.tvSeriesId, 1).to,
    }),
    KeyConditionExpression: 'pk = :pk AND sk BETWEEN :from AND :to',
    TableName: Resource.Watched.name,
  });
};

export type SeriesWatchSummary = Readonly<{
  /** Watched regular episodes (season 1 and up), as the count above */
  regularCount: number;
  /** Their codes (`S01E02`), every row with or without a date */
  regularCodes: ReadonlyArray<string>;
  /** Every watched item of the show, as the watch calendar counts them */
  items: ReadonlyArray<CalendarInput>;
}>;

/**
 * A watched item as the per-show summaries keep it (lib/rollups): enough for
 * the years list, progress and holes; parsed from the sort key plus three
 * attributes.
 */
export type CalendarInput = Readonly<{
  seasonNumber: number;
  episodeNumber: number;
  watchedAt: number;
  runtime?: number;
  dateUnknown?: boolean;
  source?: WatchSource;
}>;

type SummaryRow = Readonly<{
  seriesId: number;
  seasonNumber: number;
  episodeNumber: number;
  watchedAt?: number;
  runtime?: number;
  dateUnknown?: boolean;
  /** `watchSourceOf`: stored, or read from an older item */
  source: WatchSource | undefined;
}>;

/**
 * The summary rows of a base-table Query (a few attributes: reads are billed
 * by item size, not by what is projected, so this costs what a COUNT does),
 * consistent: the summaries are rebuilt from them right after a write
 */
async function* readSummaryRows(
  key: Pick<QueryInput, 'ExpressionAttributeValues' | 'KeyConditionExpression'>,
): AsyncGenerator<SummaryRow> {
  for await (const page of queryPages({
    ...key,
    ConsistentRead: true,
    ExpressionAttributeNames: {
      '#dateUnknown': 'dateUnknown',
      '#importId': 'importId',
      '#provider': 'watchProviderName',
      '#runtime': 'runtime',
      '#sk': 'sk',
      '#source': 'source',
      '#watchedAt': 'watchedAt',
    },
    ProjectionExpression:
      '#sk, #watchedAt, #runtime, #dateUnknown, #source, #importId, #provider',
    TableName: Resource.Watched.name,
  })) {
    for (const raw of page.Items ?? []) {
      const item = unmarshall(raw) as Readonly<{
        sk: string;
        watchedAt?: number;
        runtime?: number;
        dateUnknown?: boolean;
        importId?: string;
        source?: string;
        watchProviderName?: string | null;
      }>;
      const match = EPISODE_SK.exec(item.sk);
      if (match) {
        yield {
          dateUnknown: item.dateUnknown,
          episodeNumber: Number(match[3]),
          runtime: item.runtime,
          seasonNumber: Number(match[2]),
          seriesId: Number(match[1]),
          source: watchSourceOf(item),
          watchedAt: item.watchedAt,
        };
      }
    }
  }
}

/** A dated row as the watch calendar counts it; undefined without a date */
const toCalendarInput = (row: SummaryRow): CalendarInput | undefined =>
  typeof row.watchedAt === 'number'
    ? {
        dateUnknown: row.dateUnknown,
        episodeNumber: row.episodeNumber,
        runtime: row.runtime,
        seasonNumber: row.seasonNumber,
        ...(row.source && { source: row.source }),
        watchedAt: row.watchedAt,
      }
    : undefined;

/**
 * For the watched stream to place a show in the lists and the watch calendar.
 * One consistent Query (`readSummaryRows`): it runs right after a write.
 */
export const getSeriesWatchSummary = async (
  input: SeriesInput,
): Promise<SeriesWatchSummary> => {
  const regularCodes: string[] = [];
  const items: CalendarInput[] = [];

  for await (const row of readSummaryRows({
    ExpressionAttributeValues: marshall({
      ':from': seriesSkRange(input.tvSeriesId, 0).from,
      ':pk': watchedPk(input.userId),
      ':to': seriesSkRange(input.tvSeriesId, 0).to,
    }),
    KeyConditionExpression: 'pk = :pk AND #sk BETWEEN :from AND :to',
  })) {
    if (row.seasonNumber > 0) {
      regularCodes.push(episodeCode(row));
    }
    const item = toCalendarInput(row);
    if (item) {
      items.push(item);
    }
  }

  return {
    items,
    regularCodes,
    regularCount: regularCodes.length,
  };
};

/**
 * Regular episodes are season 1 and up (a show with specials only is there with
 * 0); the totals are the stored counters' true values. One consistent
 * base-table Query of the user's partition, a few attributes: the nightly job,
 * and the source counters' first read.
 */
export const getWatchedBySeries = async (
  userId: string,
): Promise<
  Readonly<{
    bySeries: ReadonlyMap<
      number,
      Readonly<{
        regular: number;
        lastWatchedAt: number;
        items: ReadonlyArray<CalendarInput>;
      }>
    >;
    totals: Readonly<{
      count: number;
      runtime: number;
      sources: WatchSourceCounts;
    }>;
  }>
> => {
  const bySeries = new Map<
    number,
    { regular: number; lastWatchedAt: number; items: CalendarInput[] }
  >();
  const totals = { count: 0, runtime: 0 };
  const sources = Object.fromEntries(
    WATCH_SOURCES.map((source) => [source, 0]),
  ) as Record<WatchSource, number>;
  let unknown = 0;

  for await (const row of readSummaryRows(userKeyCondition(userId))) {
    const isRegular = row.seasonNumber > 0;
    const entry = bySeries.get(row.seriesId) ?? {
      items: [],
      lastWatchedAt: 0,
      regular: 0,
    };
    entry.lastWatchedAt = Math.max(entry.lastWatchedAt, row.watchedAt ?? 0);
    entry.regular += isRegular ? 1 : 0;
    const item = toCalendarInput(row);
    if (item) {
      entry.items.push(item);
    }
    bySeries.set(row.seriesId, entry);
    if (isRegular) {
      totals.count += 1;
      totals.runtime += row.runtime || 0;
      if (row.source) {
        sources[row.source] += 1;
      } else {
        unknown += 1;
      }
    }
  }

  return { bySeries, totals: { ...totals, sources: { sources, unknown } } };
};

/**
 * The watched episodes of one season, first to last, as stored minus the
 * keys: every page, so a scope mark never rewrites, and a scope unmark never
 * leaves, an episode past the first page of a long daily season.
 */
export const getWatchedForSeason = async <
  K extends keyof WatchedItem = keyof WatchedItem,
>(
  input: SeriesInput &
    AttributesOption<K> &
    Readonly<{
      seasonNumber: number;
    }>,
) => {
  const items = await inEpisodeOrder(
    input.attributes,
    (attributes) =>
      queryAll<Pick<WatchedItem, K>>({
        ...(attributes && projection(attributes)),
        ExpressionAttributeValues: marshall({
          ':pk': seriesIndexPk(input.userId, input.tvSeriesId),
          ':season': seasonIndexPrefix(input.seasonNumber),
        }),
        IndexName: 'gsi1',
        KeyConditionExpression: 'gsi1pk = :pk AND begins_with(gsi1sk, :season)',
        Limit: 1000,
        TableName: Resource.Watched.name,
      }),
    'asc',
  );
  return items.map(toWatchedItemResponse);
};

// A user's dated items are on gsi2 under `USER#<userId>#WATCHED`, sorted by
// `watchedAt`; a range applies only when both ends are set
const datedKeyCondition = ({
  endDate,
  startDate,
  userId,
}: Readonly<{ userId: string; startDate?: Date; endDate?: Date }>) => {
  const range =
    startDate && endDate
      ? { ':end': endDate.getTime(), ':start': startDate.getTime() }
      : undefined;
  return {
    ExpressionAttributeValues: marshall({
      ':pk': historyIndexPk(userId),
      ...range,
    }),
    IndexName: 'gsi2',
    KeyConditionExpression: range
      ? 'gsi2pk = :pk AND gsi2sk BETWEEN :start AND :end'
      : 'gsi2pk = :pk',
  };
};

export const getWatched = async <
  K extends keyof WatchedItem = keyof WatchedItem,
>(
  input: AttributesOption<K> &
    Readonly<{
      userId: string;
      startDate?: Date;
      endDate?: Date;
      options?: Omit<PaginationOptions, 'sortBy'>;
    }>,
): Promise<WatchedPage<K>> => {
  const { limit = 20, cursor, sortDirection = 'desc' } = input.options ?? {};

  const result = await client.send(
    new QueryCommand({
      ...datedKeyCondition(input),
      ...(input.attributes && projection(input.attributes)),
      ExclusiveStartKey: decodeCursor(cursor),
      Limit: limit,
      ScanIndexForward: sortDirection === 'asc',
      TableName: Resource.Watched.name,
    }),
  );

  return {
    items: toReadWatchedItems<K>(result.Items),
    nextCursor: encodeCursor(result.LastEvaluatedKey),
  };
};

/** Every streaming sync's rows and Plex's: what the member's services brought in */
const servicesFilter = () => {
  const sources = Object.fromEntries(
    WATCH_SOURCES.filter(isServiceSource).map((source, index) => [
      `:src${index}`,
      source,
    ]),
  );
  const tags = Object.fromEntries(
    CONNECTION_SERVICES.map((each, index) => [
      `:tag${index}`,
      syncTagPrefix(each),
    ]),
  );
  const tagged = Object.keys(tags)
    .map((tag) => `begins_with(#imp, ${tag})`)
    .join(' OR ');
  return {
    ExpressionAttributeNames: {
      '#imp': 'importId',
      '#prov': 'watchProviderName',
      '#src': 'source',
    },
    ExpressionAttributeValues: {
      ...sources,
      ...tags,
      ':plex': PLEX_PROVIDER_NAME,
    },
    // Stored, or read from an older record as `watchSourceOf` reads it
    FilterExpression: `(#src IN (${Object.keys(sources).join(', ')}) OR (attribute_not_exists(#src) AND (${tagged} OR (attribute_not_exists(#imp) AND #prov = :plex))))`,
  };
};

/**
 * A FilterExpression keeping the items `watchSourceOf` gives `source`: its
 * stored value, or for an older item without one what its import id or
 * provider says. Every import id stored is a UUID or a sync tag (both are
 * validated before a write), so "an import id that is no sync tag" is a CSV.
 */
const sourceFilter = (source: WatchSourceFilter) => {
  if (source === 'services') {
    return servicesFilter();
  }
  const names = { '#imp': 'importId', '#src': 'source' };
  const values = { ':src': source };
  const older = (condition: string) =>
    `(#src = :src OR (attribute_not_exists(#src) AND ${condition}))`;
  const service = serviceOfSource(source);
  if (service) {
    return {
      ExpressionAttributeNames: names,
      ExpressionAttributeValues: { ...values, ':tag': syncTagPrefix(service) },
      FilterExpression: older('begins_with(#imp, :tag)'),
    };
  }
  switch (source) {
    case 'here':
      // Never read from an older item: a hand mark and an early import look alike
      return {
        ExpressionAttributeNames: { '#src': 'source' },
        ExpressionAttributeValues: values,
        FilterExpression: '#src = :src',
      };
    case 'plex':
      return {
        ExpressionAttributeNames: { ...names, '#prov': 'watchProviderName' },
        ExpressionAttributeValues: { ...values, ':plex': PLEX_PROVIDER_NAME },
        FilterExpression: older('attribute_not_exists(#imp) AND #prov = :plex'),
      };
    default: {
      const tags = Object.fromEntries(
        CONNECTION_SERVICES.map((each, index) => [
          `:tag${index}`,
          syncTagPrefix(each),
        ]),
      );
      return {
        ExpressionAttributeNames: names,
        ExpressionAttributeValues: { ...values, ...tags },
        FilterExpression: older(
          [
            'attribute_exists(#imp)',
            ...Object.keys(tags).map((tag) => `NOT begins_with(#imp, ${tag})`),
          ].join(' AND '),
        ),
      };
    }
  }
};

/**
 * Items a source-filtered read evaluates per Query after its first, which
 * asks only for the page's room (a source that is most of the history fills
 * it without reading past it)
 */
const SOURCE_READ_PAGE = 250;
/**
 * At most this many items (any source) are read for one filtered page or
 * one nearest-watch look: a rare source on a long history returns a short
 * page, even an empty one, with a cursor to read on from (the web reads on)
 */
const SOURCE_SCAN_CAP = 2000;

/** The gsi2 key of a stored item: where a read that stops after it carries on */
const historyKeyOf = (item: Readonly<Record<string, AttributeValue>>) =>
  Object.fromEntries(
    ['gsi2pk', 'gsi2sk', 'pk', 'sk'].flatMap((key) =>
      item[key] ? [[key, item[key]]] : [],
    ),
  );

const sourceQuery = (
  input: Readonly<{
    from: WatchSourceFilter;
    key: Pick<
      QueryInput,
      'ExpressionAttributeValues' | 'KeyConditionExpression'
    >;
    ascending: boolean;
  }>,
): QueryInput => {
  const filter = sourceFilter(input.from);
  return {
    ExpressionAttributeNames: filter.ExpressionAttributeNames,
    ExpressionAttributeValues: {
      ...input.key.ExpressionAttributeValues,
      ...marshall(filter.ExpressionAttributeValues),
    },
    FilterExpression: filter.FilterExpression,
    IndexName: 'gsi2',
    KeyConditionExpression: input.key.KeyConditionExpression,
    Limit: SOURCE_READ_PAGE,
    ScanIndexForward: input.ascending,
    TableName: Resource.Watched.name,
  };
};

/**
 * `getWatched` with only one source's watches (`sourceFilter`). The filter
 * applies after each Query's `Limit`, so it reads on until the page holds
 * `limit` of them, the range ends, or SOURCE_SCAN_CAP items were read: a
 * page can come back short, or empty, with a `nextCursor`. A page that holds
 * more than it needs stops after its last kept item, which the cursor then
 * names.
 */
export const getWatchedFrom = async (
  input: Readonly<{
    userId: string;
    from: WatchSourceFilter;
    startDate?: Date;
    endDate?: Date;
    options?: Omit<PaginationOptions, 'sortBy'>;
  }>,
): Promise<WatchedPage<keyof WatchedItem>> => {
  const { limit = 20, cursor, sortDirection = 'desc' } = input.options ?? {};
  const query = sourceQuery({
    ascending: sortDirection === 'asc',
    from: input.from,
    key: datedKeyCondition(input),
  });
  const kept: Record<string, AttributeValue>[] = [];
  let start = decodeCursor(cursor);
  let scanned = 0;
  while (true) {
    const page = await client.send(
      new QueryCommand({
        ...query,
        ExclusiveStartKey: start,
        Limit: scanned === 0 ? Math.min(limit, SOURCE_READ_PAGE) : query.Limit,
      }),
    );
    scanned += page.ScannedCount ?? 0;
    const matched = page.Items ?? [];
    const room = limit - kept.length;
    if (matched.length > room) {
      kept.push(...matched.slice(0, room));
      start = historyKeyOf(kept.at(-1) ?? {});
      break;
    }
    kept.push(...matched);
    start = page.LastEvaluatedKey;
    if (!start || kept.length === limit || scanned >= SOURCE_SCAN_CAP) {
      break;
    }
  }
  return {
    items: toReadWatchedItems(kept),
    nextCursor: encodeCursor(start),
  };
};

/**
 * When the source's oldest watch after `after` (epoch ms) was, from one
 * filtered read that stops at the first; null when there is none, or none
 * within SOURCE_SCAN_CAP items
 */
export const nearestWatchFrom = async (
  input: Readonly<{
    after: number;
    from: WatchSourceFilter;
    userId: string;
  }>,
): Promise<number | null> => {
  let scanned = 0;
  for await (const page of queryPages(
    sourceQuery({
      ascending: true,
      from: input.from,
      key: {
        ExpressionAttributeValues: marshall({
          ':at': input.after,
          ':pk': historyIndexPk(input.userId),
        }),
        KeyConditionExpression: 'gsi2pk = :pk AND gsi2sk > :at',
      },
    }),
  )) {
    const [first] = page.Items ?? [];
    if (first?.watchedAt?.N) {
      return Number(first.watchedAt.N);
    }
    scanned += page.ScannedCount ?? 0;
    if (scanned >= SOURCE_SCAN_CAP) {
      break;
    }
  }
  return null;
};

// Every watched item of a user, dated or not, is in the base table under
// `USER#<userId>` with an `SERIES#...` sort key
const userKeyCondition = (userId: string) => ({
  ExpressionAttributeValues: marshall({
    ':pk': watchedPk(userId),
    ':prefix': WATCHED_SK_PREFIX,
  }),
  KeyConditionExpression: 'pk = :pk AND begins_with(sk, :prefix)',
});

/**
 * All watched items in a date range (gsi2: dated items only, newest first),
 * or all time (base table: undated items too) without a range.
 */
export const getAllWatched = <K extends keyof WatchedItem = keyof WatchedItem>(
  input: AttributesOption<K> &
    Readonly<{
      userId: string;
      startDate?: Date;
      endDate?: Date;
    }>,
) =>
  readAllPages<K>({
    ...(input.startDate && input.endDate
      ? {
          ...datedKeyCondition(input),
          Limit: 1000,
          ScanIndexForward: false,
        }
      : userKeyCondition(input.userId)),
    ...(input.attributes && projection(input.attributes)),
    TableName: Resource.Watched.name,
  });

/**
 * Watched regular episodes in a date range (gsi2: dated items only), or all
 * time (base table: undated items count too) without a range. Specials
 * (season 0) never count, as in every stat (lib/stats `countsInStats`): a
 * filter, so the read costs what the plain COUNT did.
 */
export const getWatchedCount = async (
  input: Readonly<{
    userId: string;
    startDate?: Date;
    endDate?: Date;
  }>,
) => {
  const regularOnly = {
    ExpressionAttributeNames: { '#season': 'seasonNumber' },
    FilterExpression: '#season > :special',
  };

  const key =
    input.startDate && input.endDate
      ? datedKeyCondition(input)
      : userKeyCondition(input.userId);
  return countQuery({
    ...key,
    ...regularOnly,
    ExpressionAttributeValues: {
      ...key.ExpressionAttributeValues,
      ...marshall({ ':special': 0 }),
    },
    TableName: Resource.Watched.name,
  });
};

type WatchedEpisodeKey = Readonly<{
  /** The import (or sync chain) that wrote it; null: marked any other way */
  importId: string | null;
  /** Where it came from (`watchSourceOf`): stored, or read from an older record */
  source: WatchSource | undefined;
  watchedAt: number | null;
}>;

/**
 * The episode codes (`SERIES#<id>#S001#E001` sort keys) a user has of some
 * shows: one consistent base-table Query per show (bounded concurrency).
 */
export const getWatchedEpisodeKeys = async (
  userId: string,
  seriesIds: ReadonlyArray<number>,
): Promise<ReadonlyMap<string, WatchedEpisodeKey>> => {
  const limit = createLimiter(BASE_QUERY_CONCURRENCY);
  const keys = new Map<string, WatchedEpisodeKey>();

  await Promise.all(
    [...new Set(seriesIds)].map((seriesId) =>
      limit(async () => {
        for await (const page of queryPages({
          ConsistentRead: true,
          ExpressionAttributeNames: { '#source': 'source' },
          ExpressionAttributeValues: marshall({
            ':pk': watchedPk(userId),
            ':prefix': seriesSkPrefix(seriesId),
          }),
          KeyConditionExpression: 'pk = :pk AND begins_with(sk, :prefix)',
          ProjectionExpression:
            'sk, importId, watchedAt, #source, watchProviderName',
          TableName: Resource.Watched.name,
        })) {
          for (const item of page.Items ?? []) {
            if (item.sk?.S) {
              const importId = item.importId?.S ?? null;
              keys.set(item.sk.S, {
                importId,
                source: watchSourceOf({
                  importId,
                  source: item.source?.S,
                  watchProviderName: item.watchProviderName?.S,
                }),
                watchedAt: item.watchedAt?.N ? Number(item.watchedAt.N) : null,
              });
            }
          }
        }
      }),
    ),
  );

  return keys;
};

/** Marks per page of the media server read: the first page is all a light user costs */
const SCROBBLE_PAGE = 100;
/** At most this many marks (any source) are read for one status: 20 pages */
const SCROBBLE_SCAN_CAP = 2000;
/** At most this many media server marks are kept for the week */
const SCROBBLE_WEEK_CAP = 200;
const RECENT_LIMIT = 5;
/**
 * The week's marks reach back 8 days: the viewer's "last seven days ending
 * today" starts at most 7 days and a DST hour before now in any time zone,
 * and only the browser knows which zone that is.
 */
const WEEK_REACH_MS = 8 * 24 * 60 * 60 * 1000;

type ScrobbleMark = Pick<
  WatchedItem,
  | 'episodeNumber'
  | 'episodeTitle'
  | 'seasonNumber'
  | 'seriesId'
  | 'title'
  | 'watchedAt'
>;

/** A mark as a status shows it (no empty episode title) */
const toRecent = ({
  episodeNumber,
  episodeTitle,
  seasonNumber,
  seriesId,
  title,
  watchedAt,
}: ScrobbleMark): RecentScrobble => ({
  episodeNumber,
  ...(episodeTitle && { episodeTitle }),
  seasonNumber,
  seriesId,
  title,
  watchedAt,
});

/**
 * The marks made through a media server or a sync (`watchProviderName`, e.g.
 * "Plex", "Netflix"), newest first: `recent` the latest 5, `week` every one of
 * the last 8 days (at most 200). The provider filter on gsi2 applies after a
 * page's `Limit`, so the Query keeps paging (100 marks a page, any source)
 * until a page ends before `since` with 5 marks in (most users: one page), 200
 * media server marks are in, or 2,000 marks were read: only a week with more
 * hand marks than that loses its oldest days. Past the week it reads on until
 * `recent` is full, so a service whose plays are all older (a first sync of
 * last year's) still shows its latest. `through`, a sync's newest play, starts
 * the read there, so marks made since from elsewhere are never read.
 */
export const getMarksByProvider = async ({
  importIdPrefix,
  providerName,
  through,
  userId,
}: Readonly<{
  /** Only marks whose import id starts with this (a sync's tag) */
  importIdPrefix?: string;
  providerName: string;
  /** No mark of the provider is newer than this (epoch ms) */
  through?: number;
  userId: string;
}>): Promise<
  Readonly<{
    recent: ReadonlyArray<RecentScrobble>;
    week: ReadonlyArray<RecentScrobble>;
  }>
> => {
  const since = Date.now() - WEEK_REACH_MS;
  const marks: ScrobbleMark[] = [];
  let scanned = 0;
  for await (const page of queryPages({
    ExpressionAttributeNames: {
      '#e': 'episodeNumber',
      '#et': 'episodeTitle',
      ...(importIdPrefix && { '#i': 'importId' }),
      '#p': 'watchProviderName',
      '#s': 'seasonNumber',
      '#sid': 'seriesId',
      '#t': 'title',
      '#w': 'watchedAt',
    },
    ExpressionAttributeValues: marshall({
      ':pk': historyIndexPk(userId),
      ':provider': providerName,
      ...(importIdPrefix && { ':importIdPrefix': importIdPrefix }),
      ...(through !== undefined && { ':through': through }),
    }),
    FilterExpression: importIdPrefix
      ? '#p = :provider AND begins_with(#i, :importIdPrefix)'
      : '#p = :provider',
    IndexName: 'gsi2',
    KeyConditionExpression:
      through === undefined
        ? 'gsi2pk = :pk'
        : 'gsi2pk = :pk AND gsi2sk <= :through',
    Limit: SCROBBLE_PAGE,
    ProjectionExpression: '#sid, #t, #s, #e, #et, #w',
    ScanIndexForward: false,
    TableName: Resource.Watched.name,
  })) {
    for (const item of page.Items ?? []) {
      marks.push(unmarshall(item) as ScrobbleMark);
    }
    scanned += page.ScannedCount ?? 0;
    const reached = Number(page.LastEvaluatedKey?.gsi2sk?.N ?? 0);
    // Past the week, read on only for `recent`
    const weekRead = reached < since;
    if (
      (weekRead && marks.length >= RECENT_LIMIT) ||
      scanned >= SCROBBLE_SCAN_CAP ||
      marks.length >= SCROBBLE_WEEK_CAP
    ) {
      break;
    }
  }

  return {
    recent: marks.slice(0, RECENT_LIMIT).map(toRecent),
    week: marks
      .filter((mark) => mark.watchedAt >= since)
      .slice(0, SCROBBLE_WEEK_CAP)
      .map(toRecent),
  };
};

const OWN_MARK_REACH_MS = 24 * 60 * 60 * 1000;

/**
 * The member's mark of an episode a service names only by its titles, within a
 * day of when the service dates it: a sync writes nothing for an episode
 * already watched, so its card has only the service's words without this.
 */
export const getMarkOfTitles = async ({
  episodeTitle,
  title,
  userId,
  watchedAt,
}: Readonly<{
  episodeTitle: string;
  title: string;
  userId: string;
  watchedAt: number;
}>): Promise<RecentScrobble | null> => {
  const { Items = [] } = await client.send(
    new QueryCommand({
      ExpressionAttributeNames: {
        '#e': 'episodeNumber',
        '#et': 'episodeTitle',
        '#s': 'seasonNumber',
        '#sid': 'seriesId',
        '#t': 'title',
        '#w': 'watchedAt',
      },
      ExpressionAttributeValues: marshall({
        ':from': watchedAt - OWN_MARK_REACH_MS,
        ':pk': historyIndexPk(userId),
        ':to': watchedAt + OWN_MARK_REACH_MS,
      }),
      IndexName: 'gsi2',
      KeyConditionExpression: 'gsi2pk = :pk AND gsi2sk BETWEEN :from AND :to',
      Limit: SCROBBLE_PAGE,
      ProjectionExpression: '#sid, #t, #s, #e, #et, #w',
      ScanIndexForward: false,
      TableName: Resource.Watched.name,
    }),
  );
  const mark = Items.map((item) => unmarshall(item) as ScrobbleMark).find(
    (each) =>
      titleKey(each.title) === titleKey(title) &&
      titleKey(each.episodeTitle ?? '') === titleKey(episodeTitle),
  );
  return mark ? toRecent(mark) : null;
};
