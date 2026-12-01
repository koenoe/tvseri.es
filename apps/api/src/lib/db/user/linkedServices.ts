import {
  ConditionalCheckFailedException,
  UpdateItemCommand,
} from '@aws-sdk/client-dynamodb';
import { marshall } from '@aws-sdk/util-dynamodb';
import type {
  ConnectionService,
  User,
  WatchProvider,
} from '@tvseri.es/schemas';
import { CONNECTION_PROVIDERS, sameService, userKey } from '@tvseri.es/utils';
import { Resource } from 'sst';

import { withLinkedServices } from '@/lib/watchProviders';
import client from '../client';
import { linkedServices } from '../connections/linked';
import { type UserRecord, updateUser } from '.';

/**
 * A connected service is always one of the member's services, but before
 * that rule a member could remove one. The first time a member is read
 * without the mark, their connected services that are missing join the end
 * of their list, and the mark is set, in one write: every write since keeps
 * them there (a link adds it, a save keeps it, only Disconnect takes it out),
 * so this is a query once per member, never per request. A failure leaves
 * the member as read, and the next request tries again.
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
    const added = kept.slice(current.length);
    const now = new Date().toISOString();
    await client.send(
      new UpdateItemCommand({
        ConditionExpression:
          'attribute_exists(pk) AND attribute_not_exists(linkedServicesKeptAt)',
        ExpressionAttributeValues: marshall({
          ':added': added,
          ':none': [],
          ':now': now,
        }),
        Key: marshall({ pk: userKey(record.id) }),
        TableName: Resource.Users.name,
        UpdateExpression: `SET ${
          added.length > 0
            ? 'watchProviders = list_append(if_not_exists(watchProviders, :none), :added), '
            : ''
        }linkedServicesKeptAt = :now`,
      }),
    );
    return { ...record, linkedServicesKeptAt: now, watchProviders: kept };
  } catch (error) {
    // Another request kept them a moment ago: this read is a little behind
    if (!(error instanceof ConditionalCheckFailedException)) {
      console.error(`[SERVICES] keeping linked services failed: ${record.id}`);
    }
    return record;
  }
};

/** What a save of the whole list stores: the list, with every connected service kept */
export const keptOnSave = async (
  userId: string,
  list: ReadonlyArray<WatchProvider>,
): Promise<WatchProvider[]> =>
  withLinkedServices(list, await linkedServices(userId));

/**
 * Disconnect's "Also remove … from Your services": the service leaves the
 * list. Its place (0-based) for Undo, or null when it wasn't listed. Like a
 * save from Settings, the latest write wins.
 */
export const removeLinkedService = async (
  user: User,
  service: ConnectionService,
): Promise<number | null> => {
  const list = user.watchProviders ?? [];
  const at = list.findIndex((provider) =>
    sameService(provider, CONNECTION_PROVIDERS[service]),
  );
  if (at === -1) {
    return null;
  }
  await updateUser(user, {
    watchProviders: list.filter((_, index) => index !== at),
  });
  return at;
};
