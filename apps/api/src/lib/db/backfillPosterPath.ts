import {
  type AttributeValue,
  ConditionalCheckFailedException,
  ScanCommand,
  UpdateItemCommand,
} from '@aws-sdk/client-dynamodb';
import { marshall, unmarshall } from '@aws-sdk/util-dynamodb';
import { TMDB_IMAGE_PATH_REGEX } from '@tvseri.es/schemas';
import { Resource } from 'sst';

import client from './client';

const TMDB_IMAGE_URL =
  /^https?:\/\/image\.tmdb\.org\/t\/p\/[^/?#]+(\/[^/?#]+)(?:[?#].*)?$/;

/**
 * The TMDB path (`/abc.jpg`) behind a poster URL stored before `posterPath`
 * existed. The code only ever wrote `https://image.tmdb.org/t/p/<size><path>`
 * (`generateTmdbImageUrl`: `original` by default, later `buildPosterImageUrl`'s
 * `w300_and_h450_bestv2`), so any size is read and dropped; a bare path is
 * kept as it is. null when it is neither, or no path is left.
 */
export const posterPathFromImage = (posterImage: string): string | null => {
  const path = TMDB_IMAGE_PATH_REGEX.test(posterImage)
    ? posterImage
    : TMDB_IMAGE_URL.exec(posterImage)?.[1];
  return path && TMDB_IMAGE_PATH_REGEX.test(path) ? path : null;
};

/**
 * Where a poster sits. A parked watchlist copy keeps the whole original item
 * in its `item` map (db/list/index.ts), so its attributes are one level down.
 */
type Target = Readonly<{
  table: 'Watched' | 'Lists';
  prefix: string;
  /** The map holding the poster attributes; none: top level */
  parent?: 'item';
}>;

const TARGETS: ReadonlyArray<Target> = [
  { prefix: 'SERIES#', table: 'Watched' },
  { prefix: 'LIST#', table: 'Lists' },
  { parent: 'item', prefix: 'PARKED#WATCHLIST#', table: 'Lists' },
];

type Row = Readonly<{
  table: Target['table'];
  pk: string;
  sk: string;
  posterImage: string;
  /** null: no path could be derived, nothing is written for it */
  posterPath: string | null;
}>;

type Report = Readonly<{ rows: ReadonlyArray<Row>; written: number }>;

const tableName = (table: Target['table']) => Resource[table].name;

/** `#p.#a` inside the parent map, `#a` at the top level */
const attributeAt = (target: Target, name: '#image' | '#path') =>
  target.parent ? `#parent.${name}` : name;

const names = (target: Target) => ({
  '#image': 'posterImage',
  '#path': 'posterPath',
  ...(target.parent && { '#parent': target.parent }),
});

/** A scan, an admin read run once: every item that has a poster URL and no path */
const readMissing = async (target: Target) => {
  const found: Array<
    Readonly<{ pk: string; sk: string; posterImage: string }>
  > = [];
  let start: Record<string, AttributeValue> | undefined;
  do {
    const page = await client.send(
      new ScanCommand({
        ExclusiveStartKey: start,
        ExpressionAttributeNames: names(target),
        ExpressionAttributeValues: marshall({
          ':empty': '',
          ':prefix': target.prefix,
        }),
        FilterExpression: `begins_with(sk, :prefix) AND attribute_exists(${attributeAt(target, '#image')}) AND (attribute_not_exists(${attributeAt(target, '#path')}) OR ${attributeAt(target, '#path')} = :empty)`,
        ProjectionExpression: `pk, sk, ${attributeAt(target, '#image')}`,
        TableName: tableName(target.table),
      }),
    );
    for (const item of page.Items ?? []) {
      const { pk, sk, posterImage, item: parent } = unmarshall(item);
      found.push({
        pk,
        posterImage: String(posterImage ?? parent?.posterImage ?? ''),
        sk,
      });
    }
    start = page.LastEvaluatedKey;
  } while (start);
  return found;
};

/**
 * Sets one item's `posterPath` and nothing else; false when it changed since
 * the read. UpdateItem would create a missing item, so the item must exist,
 * still hold the URL that was read, and still have no path.
 */
const writePath = async (target: Target, row: Row) => {
  try {
    await client.send(
      new UpdateItemCommand({
        ConditionExpression: `attribute_exists(pk) AND ${attributeAt(target, '#image')} = :image AND (attribute_not_exists(${attributeAt(target, '#path')}) OR ${attributeAt(target, '#path')} = :empty)`,
        ExpressionAttributeNames: names(target),
        ExpressionAttributeValues: marshall({
          ':empty': '',
          ':image': row.posterImage,
          ':path': row.posterPath,
        }),
        Key: marshall({ pk: row.pk, sk: row.sk }),
        TableName: tableName(target.table),
        UpdateExpression: `SET ${attributeAt(target, '#path')} = :path`,
      }),
    );
    return true;
  } catch (error) {
    if (error instanceof ConditionalCheckFailedException) {
      return false;
    }
    throw error;
  }
};

/**
 * The one-off backfill of `posterPath` for items that store only the
 * deprecated `posterImage`: Watched's `SERIES#` rows, Lists' `LIST#` items
 * and the items inside parked watchlist copies. The path is read off the URL
 * (`posterPathFromImage`); one that yields none is reported and left alone.
 * Every write is conditional on the path still being missing, so a rerun
 * writes nothing and a path set meanwhile wins. `write: false` plans only.
 */
export const backfillPosterPath = async ({
  write,
}: Readonly<{ write: boolean }>): Promise<Report> => {
  const rows: Row[] = [];
  let written = 0;
  for (const target of TARGETS) {
    for (const found of await readMissing(target)) {
      const row: Row = {
        ...found,
        posterPath: posterPathFromImage(found.posterImage),
        table: target.table,
      };
      rows.push(row);
      if (write && row.posterPath && (await writePath(target, row))) {
        written += 1;
      }
    }
  }
  return { rows, written };
};
