import { UpdateItemCommand } from '@aws-sdk/client-dynamodb';
import { marshall } from '@aws-sdk/util-dynamodb';
import {
  type ConnectionService,
  MAX_WATCH_PROVIDERS,
  type User,
  type WatchProvider,
  type WatchProviderInput,
} from '@tvseri.es/schemas';
import { pickedServiceOf, sameService, userKey } from '@tvseri.es/utils';
import { Resource } from 'sst';

import { toWatchProvider, withLinkedServices } from '@/lib/watchProviders';
import client from '../client';
import { writeIf } from '../conditional';
import { linkedServices } from '../connections/linked';
import { findUser, type UserRecord, updateUser } from '.';

/**
 * A connected service is always one of the member's services; before that rule
 * a member could remove one. The first read without the mark appends the
 * missing ones and sets the mark in one write; every write since keeps them (a
 * link adds it, a save keeps it, only Disconnect takes it out), so this queries
 * once per member, never per request. A full list makes room
 * (`withLinkedServices`), so none is left out. A failure leaves the member as
 * read; the next request tries again.
 */
export const keepLinkedServices = async (
  record: UserRecord,
): Promise<UserRecord> => {
  if (record.linkedServicesKeptAt) {
    return record;
  }
  try {
    const current = record.watchProviders ?? [];
    const kept = withLinkedServices(current, await linkedServices(record.id));
    // Only appended: the stored items stay as they are (`readWatchProviders`
    // never rewrites them); a full list that made room is written whole
    const appended =
      kept.length > current.length &&
      current.every((provider, index) => kept[index] === provider);
    const changed =
      appended ||
      kept.length !== current.length ||
      kept.some((provider, index) => provider !== current[index]);
    let list = '';
    if (appended) {
      list =
        'watchProviders = list_append(if_not_exists(watchProviders, :none), :list), ';
    } else if (changed) {
      list = 'watchProviders = :list, ';
    }
    const now = new Date().toISOString();
    const written = await writeIf(
      new UpdateItemCommand({
        ConditionExpression:
          'attribute_exists(pk) AND attribute_not_exists(linkedServicesKeptAt)',
        ExpressionAttributeValues: marshall({
          ':now': now,
          ...(appended && {
            ':list': kept.slice(current.length),
            ':none': [],
          }),
          ...(changed && !appended && { ':list': kept }),
        }),
        Key: marshall({ pk: userKey(record.id) }),
        TableName: Resource.Users.name,
        UpdateExpression: `SET ${list}linkedServicesKeptAt = :now`,
      }),
    );
    // Another request kept them a moment ago: this read is a little behind
    return written
      ? { ...record, linkedServicesKeptAt: now, watchProviders: kept }
      : record;
  } catch {
    console.error(`[SERVICES] keeping linked services failed: ${record.id}`);
    return record;
  }
};

/**
 * Every connected service is kept, in its stored place when the page left it
 * out (the page never offers removing one; a page open since a link elsewhere
 * doesn't know it). Read consistently: a save right after a link must see it.
 */
export const keptOnSave = async (
  user: User,
  list: ReadonlyArray<WatchProvider>,
): Promise<WatchProvider[]> =>
  withLinkedServices(
    list,
    await linkedServices(user.id, true),
    user.watchProviders ?? [],
  );

/**
 * Disconnect's "Also remove … from Your services": the service leaves the
 * list, read afresh so a reorder saved a moment ago isn't undone. Its place
 * (0-based) for Undo, or null when it wasn't listed. Like a save from
 * Settings, the latest write wins.
 */
export const removeLinkedService = async (
  user: User,
  service: ConnectionService,
): Promise<number | null> => {
  const fresh = (await findUser({ consistent: true, userId: user.id })) ?? user;
  const list = fresh.watchProviders ?? [];
  // The service itself, never a plan of it picked beside it (Netflix with Ads)
  const at = list.findIndex(
    (provider) => pickedServiceOf(provider) === service,
  );
  if (at === -1) {
    return null;
  }
  await updateUser(fresh, {
    watchProviders: list.filter(
      (provider) => pickedServiceOf(provider) !== service,
    ),
  });
  return at;
};

/**
 * Adds a service to the end of the user's list, unless it's in it already
 * (by id or name) or the list is full; a full list makes room for a
 * connected service. True when added. Like a save from
 * Settings, the latest write wins.
 */
export const addWatchProvider = async (
  userId: string,
  provider: WatchProviderInput,
): Promise<boolean> => {
  const user = await findUser({ userId });
  const current = user?.watchProviders ?? [];
  // A connectable service under any region's id or name, never a plan of
  // it: Netflix with Ads listed is no Netflix
  const service = pickedServiceOf(provider);
  if (
    !user ||
    current.some((listed) =>
      service
        ? pickedServiceOf(listed) === service
        : sameService(listed, provider),
    )
  ) {
    return false;
  }
  if (current.length >= MAX_WATCH_PROVIDERS) {
    if (!service) {
      return false;
    }
    // A connected service is always listed: in a full list, the last
    // service that doesn't sync makes room
    await updateUser(user, {
      watchProviders: withLinkedServices(current, [
        ...(await linkedServices(userId, true)),
        service,
      ]),
    });
    return true;
  }
  await client.send(
    new UpdateItemCommand({
      ConditionExpression: 'attribute_exists(pk)',
      ExpressionAttributeValues: marshall({
        ':added': [toWatchProvider(provider)],
        ':none': [],
        ':now': new Date().toISOString(),
      }),
      Key: marshall({ pk: userKey(userId) }),
      TableName: Resource.Users.name,
      UpdateExpression:
        'SET watchProviders = list_append(if_not_exists(watchProviders, :none), :added), updatedAt = :now',
    }),
  );
  return true;
};
