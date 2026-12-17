import {
  DeleteItemCommand,
  GetItemCommand,
  PutItemCommand,
  UpdateItemCommand,
} from '@aws-sdk/client-dynamodb';
import { marshall, unmarshall } from '@aws-sdk/util-dynamodb';
import { titleKey } from '@tvseri.es/import';
import {
  type ConnectionService,
  ConnectionServiceSchema,
  type NotThisShow,
  NotThisShowSchema,
} from '@tvseri.es/schemas';
import { createLimiter } from '@tvseri.es/utils';
import { Resource } from 'sst';
import * as v from 'valibot';

import client from '../client';
import { queryAll } from '../query';
import {
  connectionsPk,
  matchedSk,
  NOT_MATCH_PREFIX,
  notMatchPrefix,
} from './keys';

/**
 * Not this show (HS States 4): "this service's title is not this TMDB show",
 * remembered per title as the matcher reads it (`titleKey`) and show, so
 * the service's later syncs skip that match. A sync keeps the titles it
 * matched to each show (`keepMatchedTitles`), because the marks it wrote
 * carry the show's title, not the service's, and are gone by the time the
 * viewer says so. Both live in the user's Connections partition: kept
 * across a Disconnect, deleted with the account.
 */

const table = () => Resource.Connections.name;

const notMatchKey = (
  userId: string,
  service: ConnectionService,
  title: string,
  seriesId: number,
) => ({
  pk: connectionsPk(userId),
  sk: `${notMatchPrefix(service)}${title}#${seriesId}`,
});

/** Shows a page's matches are kept for at once */
const KEEP_CONCURRENCY = 10;

/**
 * A sync's matches: the service's titles kept per show they matched (a set:
 * a title read again adds nothing). One write per show.
 */
export const keepMatchedTitles = async (
  userId: string,
  service: ConnectionService,
  matches: ReadonlyArray<Readonly<{ seriesId: number; serviceTitle: string }>>,
): Promise<void> => {
  const bySeries = new Map<number, Set<string>>();
  for (const { seriesId, serviceTitle } of matches) {
    bySeries.set(
      seriesId,
      (bySeries.get(seriesId) ?? new Set()).add(serviceTitle),
    );
  }
  const limit = createLimiter(KEEP_CONCURRENCY);
  await Promise.all(
    [...bySeries].map(([seriesId, titles]) =>
      limit(() =>
        client.send(
          new UpdateItemCommand({
            ExpressionAttributeNames: { '#titles': 'titles' },
            ExpressionAttributeValues: marshall({ ':titles': titles }),
            Key: marshall({
              pk: connectionsPk(userId),
              sk: matchedSk(service, seriesId),
            }),
            TableName: table(),
            UpdateExpression: 'ADD #titles :titles',
          }),
        ),
      ),
    ),
  );
};

/** The service's titles a sync matched to the show (none before titles were kept) */
export const matchedTitles = async (
  userId: string,
  service: ConnectionService,
  seriesId: number,
): Promise<ReadonlyArray<string>> => {
  const { Item } = await client.send(
    new GetItemCommand({
      Key: marshall({
        pk: connectionsPk(userId),
        sk: matchedSk(service, seriesId),
      }),
      TableName: table(),
    }),
  );
  const titles = Item ? unmarshall(Item).titles : undefined;
  return titles instanceof Set ? [...titles].map(String) : [];
};

/**
 * One item per title as the matcher reads it; remembering one again renews its
 * date. Returns what it remembered.
 */
export const rememberNotThisShow = async (
  userId: string,
  service: ConnectionService,
  seriesId: number,
  serviceTitles: ReadonlyArray<string>,
  now: number,
): Promise<ReadonlyArray<NotThisShow>> => {
  const byTitle = new Map<string, NotThisShow>();
  for (const serviceTitle of serviceTitles) {
    const title = titleKey(serviceTitle);
    if (title && !byTitle.has(title)) {
      byTitle.set(title, { at: now, seriesId, serviceTitle, title });
    }
  }
  const items = [...byTitle.values()];
  await Promise.all(
    items.map((item) =>
      client.send(
        new PutItemCommand({
          Item: marshall({
            ...item,
            ...notMatchKey(userId, service, item.title, seriesId),
          }),
          TableName: table(),
        }),
      ),
    ),
  );
  return items;
};

/** Forget: the next sync may match that title to the show again */
export const forgetNotThisShow = async (
  userId: string,
  service: ConnectionService,
  seriesId: number,
  title: string,
): Promise<void> => {
  await client.send(
    new DeleteItemCommand({
      Key: marshall(notMatchKey(userId, service, title, seriesId)),
      TableName: table(),
    }),
  );
};

/** The service's remembered titles, newest first */
export const listNotThisShow = async (
  userId: string,
  service: ConnectionService,
): Promise<ReadonlyArray<NotThisShow>> =>
  (
    await queryAll({
      ExpressionAttributeValues: marshall({
        ':pk': connectionsPk(userId),
        ':prefix': notMatchPrefix(service),
      }),
      KeyConditionExpression: 'pk = :pk AND begins_with(sk, :prefix)',
      TableName: table(),
    })
  )
    .flatMap((item) => {
      const parsed = v.safeParse(NotThisShowSchema, item);
      return parsed.success ? [parsed.output] : [];
    })
    .sort((a, b) => b.at - a.at);

/**
 * Whether a match of a service title to a show is one the viewer said is
 * not that show: the service's remembered titles, read once (one Query).
 * Each is keyed again from the service's own title, so one remembered under
 * an older `titleKey` rule still holds (its stored key stays what Forget
 * names).
 */
export const notThisShowOf = async (
  userId: string,
  service: ConnectionService,
): Promise<(serviceTitle: string, seriesId: number) => boolean> => {
  const remembered = new Set(
    (await listNotThisShow(userId, service)).map(
      ({ seriesId, serviceTitle }) => `${titleKey(serviceTitle)}#${seriesId}`,
    ),
  );
  return (serviceTitle, seriesId) =>
    remembered.size > 0 &&
    remembered.has(`${titleKey(serviceTitle)}#${seriesId}`);
};

/**
 * How many titles each service remembers as Not this show, linked or not
 * (one Query, keys only): Connected apps offers a service's list while it
 * isn't linked too, so it can be forgotten
 */
export const countNotThisShow = async (
  userId: string,
): Promise<Partial<Record<ConnectionService, number>>> => {
  const rows = await queryAll<{ sk?: unknown }>({
    ExpressionAttributeValues: marshall({
      ':pk': connectionsPk(userId),
      ':prefix': NOT_MATCH_PREFIX,
    }),
    KeyConditionExpression: 'pk = :pk AND begins_with(sk, :prefix)',
    ProjectionExpression: 'sk',
    TableName: table(),
  });
  const counts: Partial<Record<ConnectionService, number>> = {};
  for (const { sk } of rows) {
    const service =
      typeof sk === 'string'
        ? sk.slice(NOT_MATCH_PREFIX.length).split('#')[0]
        : '';
    if (v.is(ConnectionServiceSchema, service)) {
      counts[service] = (counts[service] ?? 0) + 1;
    }
  }
  return counts;
};
