import {
  type AttributeValue,
  ScanCommand,
  UpdateItemCommand,
} from '@aws-sdk/client-dynamodb';
import { marshall, unmarshall } from '@aws-sdk/util-dynamodb';
import type { TvSeries } from '@tvseri.es/schemas';
import { Resource } from 'sst';

import { readShow } from '@/lib/catalogue';
import client from '@/lib/db/client';
import { writeIf } from '@/lib/db/conditional';
import { LIST_PREFIX, PARKED_WATCHLIST_PREFIX } from '@/lib/db/list/keys';
import { catalogued } from '@/lib/marking/catalogued';
import { TMDB_CONCURRENCY } from '@/lib/upstream/budget';
import { createLimiter } from '@/utils/limit';

/**
 * The one-off repair of rows stored before the API took what a row shows
 * from TMDB (it used to store a client's title, slug and poster): every list
 * item, parked watchlist copy and watched row gets the show's names and
 * images as TMDB has them now, and a watched row its episode's, by the same
 * rule a write follows (lib/marking/catalogued.ts: an episode TMDB doesn't
 * list keeps no text). That includes rows whose names TMDB changed since.
 * Runtimes, dates and sources stay, so the watched stream passes over these
 * writes (`changedOnlyDisplay`): no show is placed again and no list item
 * moves. Rows of a show TMDB doesn't know are left as they are and named.
 * Reads a page of each table at a time. Idempotent: a second run changes
 * nothing. Run by the owner: scripts/repairDisplayData.ts.
 */

type Row = Record<string, unknown>;

/** What a list item copies from TMDB's show */
const listFields = (show: TvSeries) => ({
  gsi1sk: show.title.toLowerCase(),
  posterPath: show.posterPath,
  slug: show.slug,
  status: show.status,
  title: show.title,
});

/** A table's rows, a scan page at a time */
async function* scanPages(
  table: string,
  filter?: Readonly<{ expression: string; values: Row }>,
): AsyncGenerator<Row[]> {
  let start: Record<string, AttributeValue> | undefined;
  do {
    const page = await client.send(
      new ScanCommand({
        ExclusiveStartKey: start,
        ...(filter && {
          ExpressionAttributeValues: marshall(filter.values),
          FilterExpression: filter.expression,
        }),
        TableName: table,
      }),
    );
    yield (page.Items ?? []).map((item) => unmarshall(item));
    start = page.LastEvaluatedKey;
  } while (start);
}

/** The fields of `wanted` that `row` holds otherwise */
const differing = (row: Row, wanted: Row): Row =>
  Object.fromEntries(
    Object.entries(wanted).filter(([key, value]) => row[key] !== value),
  );

/** A row's new values (`set`, under the map `path` when given) and its old ones */
type Fix = Readonly<{ before: Row; key: Row; path: string | null; set: Row }>;

/** Writes a fix to a row that still exists */
const write = (table: string, { key, path, set }: Fix) => {
  const names = Object.keys(set);
  return writeIf(
    new UpdateItemCommand({
      ConditionExpression: 'attribute_exists(pk)',
      ExpressionAttributeNames: Object.fromEntries([
        ...names.map((name, index) => [`#f${index}`, name]),
        ...(path ? [['#p', path]] : []),
      ]),
      ExpressionAttributeValues: marshall(
        Object.fromEntries(
          names.map((name, index) => [`:v${index}`, set[name]]),
        ),
      ),
      Key: marshall(key),
      TableName: table,
      UpdateExpression: `SET ${names
        .map((_, index) => `${path ? '#p.' : ''}#f${index} = :v${index}`)
        .join(', ')}`,
    }),
  );
};

type DisplayRepairReport = Readonly<{
  /** List items and parked copies that hold (or held) other display data */
  listItems: number;
  watchedItems: number;
  /** How many rows each field changes in */
  fields: Readonly<Record<string, number>>;
  /**
   * Watched rows of episodes TMDB no longer lists, whose text goes (their
   * runtime stays): the one change a later run can't take back
   */
  blanked: number;
  /** Members and shows with a row that changes */
  users: number;
  series: number;
  /** Shows TMDB doesn't know: their rows are left alone */
  unknownSeries: ReadonlyArray<number>;
  written: boolean;
  /** The first changes, each field from and to, for the owner to read */
  examples: ReadonlyArray<string>;
}>;

const MAX_EXAMPLES = 20;

/** What a page's list rows should show, by the shows read so far */
const listFixesOf = (
  rows: ReadonlyArray<Row>,
  shows: ReadonlyMap<number, TvSeries | undefined>,
): Fix[] =>
  rows.flatMap((row): Fix[] => {
    const item = (row.item ?? row) as Row;
    const show = typeof item.id === 'number' ? shows.get(item.id) : undefined;
    const set = show ? differing(item, listFields(show)) : {};
    return Object.keys(set).length > 0
      ? [
          {
            before: item,
            key: { pk: row.pk, sk: row.sk },
            path: row.item ? 'item' : null,
            set,
          },
        ]
      : [];
  });

/** What a page's watched rows of known shows should show */
const watchedFixesOf = async (
  rows: ReadonlyArray<Row>,
  shows: ReadonlyMap<number, TvSeries | undefined>,
): Promise<Fix[]> => {
  const known = rows.filter((row) => shows.get(Number(row.seriesId)));
  const stored = await catalogued(
    known.map((row) => ({
      episode: {
        episodeNumber: Number(row.episodeNumber),
        runtime: Number(row.runtime ?? 0),
        seasonNumber: Number(row.seasonNumber),
      },
      tvSeries: { id: Number(row.seriesId) },
    })),
  );
  return known.flatMap((row, index): Fix[] => {
    const { episode, tvSeries } = stored[index] ?? {};
    if (!episode || !tvSeries) {
      return [];
    }
    const set = differing(row, {
      episodeAirDate: episode.airDate,
      episodeStillPath: episode.stillPath,
      episodeTitle: episode.title,
      posterPath: tvSeries.posterPath,
      slug: tvSeries.slug,
      title: tvSeries.title,
    });
    return Object.keys(set).length > 0
      ? [{ before: row, key: { pk: row.pk, sk: row.sk }, path: null, set }]
      : [];
  });
};

const exampleOf = ({ before, key, set }: Fix) =>
  `${String(key.pk)} ${String(key.sk)}: ${JSON.stringify(
    Object.fromEntries(
      Object.keys(set).map((field) => [
        field,
        { from: before[field], to: set[field] },
      ]),
    ),
  )}`;

export const repairDisplayData = async ({
  write: shouldWrite,
}: Readonly<{ write: boolean }>): Promise<DisplayRepairReport> => {
  const limit = createLimiter(TMDB_CONCURRENCY);
  const writes = createLimiter(4);
  // Every show read once for the whole run (undefined: TMDB doesn't know it)
  const shows = new Map<number, TvSeries | undefined>();
  const readShows = (ids: ReadonlyArray<number>) =>
    Promise.all(
      [...new Set(ids)]
        .filter((id) => !shows.has(id))
        .map((id) =>
          limit(async () => {
            shows.set(id, await readShow(id, 'mark'));
          }),
        ),
    );

  const fields: Record<string, number> = {};
  const users = new Set<unknown>();
  const series = new Set<number>();
  const examples: string[] = [];
  const counts = { blanked: 0, listItems: 0, watchedItems: 0 };
  const apply = async (
    table: string,
    fixes: ReadonlyArray<Fix>,
    kind: 'listItems' | 'watchedItems',
    seriesOf: (fix: Fix) => number,
  ) => {
    counts[kind] += fixes.length;
    for (const fix of fixes) {
      if (fix.set.episodeTitle === '') {
        counts.blanked += 1;
      }
      users.add(fix.key.pk);
      series.add(seriesOf(fix));
      for (const field of Object.keys(fix.set)) {
        fields[field] = (fields[field] ?? 0) + 1;
      }
      if (examples.length < MAX_EXAMPLES) {
        examples.push(exampleOf(fix));
      }
    }
    if (shouldWrite) {
      await Promise.all(fixes.map((fix) => writes(() => write(table, fix))));
    }
  };

  for await (const rows of scanPages(Resource.Lists.name, {
    expression: 'begins_with(sk, :list) OR begins_with(sk, :parked)',
    values: { ':list': LIST_PREFIX, ':parked': PARKED_WATCHLIST_PREFIX },
  })) {
    await readShows(
      rows.flatMap((row) => {
        const id = ((row.item ?? row) as Row).id;
        return typeof id === 'number' ? [id] : [];
      }),
    );
    await apply(
      Resource.Lists.name,
      listFixesOf(rows, shows),
      'listItems',
      (fix) => Number(fix.before.id),
    );
  }

  for await (const rows of scanPages(Resource.Watched.name)) {
    await readShows(rows.map((row) => Number(row.seriesId)));
    await apply(
      Resource.Watched.name,
      await watchedFixesOf(rows, shows),
      'watchedItems',
      (fix) => Number(fix.before.seriesId),
    );
  }

  return {
    ...counts,
    examples,
    fields,
    series: series.size,
    unknownSeries: [...shows].filter(([, show]) => !show).map(([id]) => id),
    users: users.size,
    written: shouldWrite,
  };
};
