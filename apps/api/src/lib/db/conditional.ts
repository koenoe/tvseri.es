import {
  type AttributeValue,
  ConditionalCheckFailedException,
  type DeleteItemCommand,
  type PutItemCommand,
  TransactionCanceledException,
  type TransactWriteItemsCommand,
  UpdateItemCommand,
} from '@aws-sdk/client-dynamodb';
import { marshall } from '@aws-sdk/util-dynamodb';

import client from './client';

export const isConditionFailure = (error: unknown) =>
  error instanceof ConditionalCheckFailedException;

/** False when its condition failed; any other error throws */
export const writeIf = async (
  command: DeleteItemCommand | PutItemCommand | UpdateItemCommand,
): Promise<boolean> => {
  try {
    // One overload per command type; the union is one of them
    await client.send(command as PutItemCommand);
    return true;
  } catch (error) {
    if (isConditionFailure(error)) {
      return false;
    }
    throw error;
  }
};

type Counter = Readonly<{
  table: string;
  key: Record<string, AttributeValue>;
  /** The table's own attribute names: the count, and the TTL attribute */
  attributes: Readonly<{ count: string; expiry: string }>;
  cap: number;
  /** Epoch seconds: set when the counter starts, kept by later takes */
  expiresAt: number;
}>;

/**
 * Takes one from a counter shared by every Lambda: one conditional
 * UpdateItem adds 1 while it is below `cap`, so a parallel burst can't slip
 * past a read. False once it has reached `cap`. The counter's key names its
 * window (a day, an hour), so the expiry set by the first take is the
 * window's: later takes never move it.
 */
export const takeBelowCap = ({
  attributes,
  cap,
  expiresAt,
  key,
  table,
}: Counter): Promise<boolean> =>
  writeIf(
    new UpdateItemCommand({
      ConditionExpression: 'attribute_not_exists(#count) OR #count < :cap',
      ExpressionAttributeNames: {
        '#count': attributes.count,
        '#expiry': attributes.expiry,
      },
      ExpressionAttributeValues: marshall({
        ':cap': cap,
        ':expiresAt': expiresAt,
        ':one': 1,
      }),
      Key: key,
      TableName: table,
      UpdateExpression:
        'ADD #count :one SET #expiry = if_not_exists(#expiry, :expiresAt)',
    }),
  );

/**
 * Null when it went through, else the indexes that failed their condition.
 * Any other cancellation (a conflict, throttling) throws, so it never reads
 * as a refusal.
 */
export const transactIf = async (
  command: TransactWriteItemsCommand,
): Promise<ReadonlyArray<
  Readonly<{ failed: boolean; item?: Record<string, AttributeValue> }>
> | null> => {
  try {
    await client.send(command);
    return null;
  } catch (error) {
    const reasons =
      error instanceof TransactionCanceledException
        ? error.CancellationReasons
        : undefined;
    if (
      !reasons?.some((reason) => reason.Code === 'ConditionalCheckFailed') ||
      reasons.some(
        (reason) =>
          reason.Code !== 'ConditionalCheckFailed' &&
          reason.Code !== 'None' &&
          reason.Code !== undefined,
      )
    ) {
      throw error;
    }
    return reasons.map((reason) => ({
      failed: reason.Code === 'ConditionalCheckFailed',
      ...(reason.Item && { item: reason.Item }),
    }));
  }
};
