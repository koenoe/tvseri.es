import {
  type AttributeValue,
  ScanCommand,
  UpdateItemCommand,
} from '@aws-sdk/client-dynamodb';
import { marshall, unmarshall } from '@aws-sdk/util-dynamodb';
import type { TvSeries, WatchProvider } from '@tvseri.es/schemas';
import { buildLogoImageUrl } from '@tvseri.es/utils';
import { Resource } from 'sst';

import { providersForWrite, readShow } from '@/lib/catalogue';
import client from '@/lib/db/client';
import { writeIf } from '@/lib/db/conditional';
import { LIST_PREFIX, PARKED_WATCHLIST_PREFIX } from '@/lib/db/list/keys';
import { catalogued } from '@/lib/marking/catalogued';
import { withProviderColors } from '@/lib/providerColors';
import { TMDB_CONCURRENCY } from '@/lib/upstream/budget';
import { createLimiter } from '@/utils/limit';

/**
 * The one-off repair of rows stored before the API took what a row shows
 * from TMDB (it used to store a client's title, slug and poster): every list
 * item, parked watchlist copy and watched row gets the show's names and
 * images as TMDB has them now, and a watched row its episode's, by the same
 * rule a write follows (lib/marking/catalogued.ts: an episode TMDB doesn't
 * list keeps no text), and the streaming service on a watched row and in a
 * member's services list TMDB's name and logo for its id (a list's changed
 * service its colour too). That includes names TMDB changed since. Runtimes,
 * dates and sources stay, so the watched stream passes over these writes
 * (`changedOnlyDisplay`): no show is placed again and no list item moves.
 * Rows of a show TMDB doesn't know, and services it doesn't list, are left
 * as they are and named.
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
          ...(Object.keys(filter.values).length > 0 && {
            ExpressionAttributeValues: marshall(filter.values),
          }),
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

/**
 * A row's new values (`set`, under the map `path` when given) and its old
 * ones; with `unless`, written only while that field still holds the old
 * value (a member's services, which a save may change meanwhile)
 */
type Fix = Readonly<{
  before: Row;
  key: Row;
  path: string | null;
  set: Row;
  unless?: string;
}>;

/** Writes a fix to a row that still exists */
const write = (table: string, { before, key, path, set, unless }: Fix) => {
  const names = Object.keys(set);
  return writeIf(
    new UpdateItemCommand({
      ConditionExpression: unless
        ? 'attribute_exists(pk) AND #u = :u'
        : 'attribute_exists(pk)',
      ExpressionAttributeNames: Object.fromEntries([
        ...names.map((name, index) => [`#f${index}`, name]),
        ...(path ? [['#p', path]] : []),
        ...(unless ? [['#u', unless]] : []),
      ]),
      ExpressionAttributeValues: marshall(
        Object.fromEntries([
          ...names.map((name, index) => [`:v${index}`, set[name]]),
          ...(unless ? [[':u', before[unless]]] : []),
        ]),
        { removeUndefinedValues: true },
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
  /** Members' services lists with a service TMDB names otherwise */
  services: number;
  /** Shows TMDB doesn't know: their rows are left alone */
  unknownSeries: ReadonlyArray<number>;
  /** Services TMDB doesn't list: left as stored, on rows and in lists */
  unknownProviders: ReadonlyArray<number>;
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

/** A stored row's service id, when it names one */
const providerIdOf = (value: unknown): number | null =>
  typeof value === 'number' && Number.isInteger(value) ? value : null;

/** What a page's watched rows of known shows should show */
const watchedFixesOf = async (
  rows: ReadonlyArray<Row>,
  shows: ReadonlyMap<number, TvSeries | undefined>,
  providers: ReadonlyMap<number, WatchProvider | undefined>,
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
    const providerId = providerIdOf(row.watchProviderId);
    const provider =
      providerId === null ? undefined : providers.get(providerId);
    const set = differing(row, {
      episodeAirDate: episode.airDate,
      episodeStillPath: episode.stillPath,
      episodeTitle: episode.title,
      posterPath: tvSeries.posterPath,
      slug: tvSeries.slug,
      title: tvSeries.title,
      ...(provider && {
        watchProviderLogoPath: provider.logoPath,
        watchProviderName: provider.name,
      }),
    });
    return Object.keys(set).length > 0
      ? [{ before: row, key: { pk: row.pk, sk: row.sk }, path: null, set }]
      : [];
  });
};

/**
 * A member's services list as TMDB names each service: a service whose name
 * or logo differ gets TMDB's, with its colour worked out again; the rest,
 * and services TMDB doesn't list, stay as they are. Null when nothing differs.
 */
const servicesFixOf = async (
  row: Row,
  providers: ReadonlyMap<number, WatchProvider | undefined>,
): Promise<Fix | null> => {
  const list = Array.isArray(row.watchProviders)
    ? (row.watchProviders as ReadonlyArray<Row>)
    : [];
  const stale = list.flatMap((entry) => {
    const id = providerIdOf(entry.id);
    const provider = id === null ? undefined : providers.get(id);
    return provider &&
      (entry.name !== provider.name || entry.logoPath !== provider.logoPath)
      ? [provider]
      : [];
  });
  if (stale.length === 0) {
    return null;
  }
  const coloured = new Map(
    (await withProviderColors(stale)).map((provider) => [
      provider.id,
      provider,
    ]),
  );
  const fixed = list.map((entry) => {
    const id = providerIdOf(entry.id);
    const provider = id === null ? undefined : coloured.get(id);
    return provider
      ? {
          ...provider,
          logo: provider.logoPath ? buildLogoImageUrl(provider.logoPath) : '',
        }
      : entry;
  });
  return {
    before: row,
    key: { pk: row.pk },
    path: null,
    set: { watchProviders: fixed },
    unless: 'watchProviders',
  };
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

  // Every service read once for the whole run (undefined: TMDB doesn't list it)
  const providers = new Map<number, WatchProvider | undefined>();
  const readProviders = async (ids: ReadonlyArray<number>) => {
    const missing = [...new Set(ids)].filter((id) => !providers.has(id));
    if (missing.length === 0) {
      return;
    }
    const known = await providersForWrite(missing, { unknown: 'drop' });
    for (const id of missing) {
      providers.set(id, known.get(id));
    }
  };

  const fields: Record<string, number> = {};
  const users = new Set<unknown>();
  const series = new Set<number>();
  const examples: string[] = [];
  const counts = { blanked: 0, listItems: 0, services: 0, watchedItems: 0 };
  const apply = async (
    table: string,
    fixes: ReadonlyArray<Fix>,
    kind: 'listItems' | 'services' | 'watchedItems',
    seriesOf: (fix: Fix) => number | null,
  ) => {
    counts[kind] += fixes.length;
    for (const fix of fixes) {
      if (fix.set.episodeTitle === '') {
        counts.blanked += 1;
      }
      users.add(fix.key.pk);
      const ofSeries = seriesOf(fix);
      if (ofSeries !== null) {
        series.add(ofSeries);
      }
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
    await Promise.all([
      readShows(rows.map((row) => Number(row.seriesId))),
      readProviders(
        rows.flatMap((row) => {
          const id = providerIdOf(row.watchProviderId);
          return id === null ? [] : [id];
        }),
      ),
    ]);
    await apply(
      Resource.Watched.name,
      await watchedFixesOf(rows, shows, providers),
      'watchedItems',
      (fix) => Number(fix.before.seriesId),
    );
  }

  for await (const rows of scanPages(Resource.Users.name, {
    expression: 'attribute_exists(watchProviders)',
    values: {},
  })) {
    await readProviders(
      rows.flatMap((row) =>
        Array.isArray(row.watchProviders)
          ? (row.watchProviders as ReadonlyArray<Row>).flatMap((entry) => {
              const id = providerIdOf(entry.id);
              return id === null ? [] : [id];
            })
          : [],
      ),
    );
    const fixes = await Promise.all(
      rows.map((row) => servicesFixOf(row, providers)),
    );
    await apply(
      Resource.Users.name,
      fixes.filter((fix): fix is Fix => fix !== null),
      'services',
      () => null,
    );
  }

  return {
    ...counts,
    examples,
    fields,
    series: series.size,
    unknownProviders: [...providers]
      .filter(([, provider]) => !provider)
      .map(([id]) => id),
    unknownSeries: [...shows].filter(([, show]) => !show).map(([id]) => id),
    users: users.size,
    written: shouldWrite,
  };
};
