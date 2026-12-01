import { randomBytes } from 'node:crypto';
import {
  type AttributeValue,
  DeleteItemCommand,
  GetItemCommand,
  PutItemCommand,
} from '@aws-sdk/client-dynamodb';
import { marshall, unmarshall } from '@aws-sdk/util-dynamodb';
import {
  type ConnectionService,
  ConnectionServiceSchema,
  LINK_CODE_LIFETIME_MS,
  type LinkCode,
} from '@tvseri.es/schemas';
import { Resource } from 'sst';
import * as v from 'valibot';

import client from '../client';
import { isConditionFailure, writeIf } from '../conditional';
import { connectionsPk } from './keys';
import type { SyncScope } from './sync';

/**
 * Link codes: minted on the service's card, handed back by the extension with
 * the session. Five minutes, bound to viewer and service, one live per
 * viewer. Single use for linking, but spent only once the session's test
 * read passed: a failed read (signed out, say) leaves it for another try.
 * A manual-sync service's Sync now mints one that carries the sync it asks
 * for (`sync`): the link it makes runs it.
 */

const table = () => Resource.Connections.name;

const codeKeyPlain = (code: string) => ({ pk: `CODE#${code}`, sk: 'CODE' });
const codeKey = (code: string) => marshall(codeKeyPlain(code));
const pointerKeyPlain = (userId: string) => ({
  pk: connectionsPk(userId),
  sk: 'LINKCODE',
});
const pointerKey = (userId: string) => marshall(pointerKeyPlain(userId));

const CodeItemSchema = v.object({
  expiresAt: v.number(),
  sync: v.optional(v.object({ since: v.nullable(v.number()) })),
  userId: v.string(),
});
const PointerItemSchema = v.object({ code: v.string() });

/** Whose a live code is, and the sync it asks for (a Sync now's; else null) */
export type LinkCodeOwner = Readonly<{
  sync: SyncScope | null;
  userId: string;
}>;

/** Small on purpose (typed by hand), hence single use and rate-limited (./linkAttempts.ts) */
const generateCode = () =>
  String(randomBytes(2).readUInt16BE(0) % 10_000).padStart(4, '0');

const MINT_ATTEMPTS = 5;

/** Deletes a code only while it is still this user's (never a reissued one) */
const deleteOwnCode = (code: string, userId: string) =>
  writeIf(
    new DeleteItemCommand({
      ConditionExpression: 'userId = :userId',
      ExpressionAttributeValues: marshall({ ':userId': userId }),
      Key: codeKey(code),
      TableName: table(),
    }),
  );

/** Claims a free code (or an expired one TTL hasn't swept yet) */
const claimCode = async (
  userId: string,
  service: ConnectionService,
  now: number,
  expiresAt: number,
  sync: SyncScope | undefined,
) => {
  for (let attempt = 1; ; attempt += 1) {
    const code = generateCode();
    try {
      await client.send(
        new PutItemCommand({
          ConditionExpression: 'attribute_not_exists(pk) OR expiresAt <= :now',
          ExpressionAttributeValues: marshall({ ':now': now }),
          Item: marshall({
            expiresAt,
            ...codeKeyPlain(code),
            service,
            ...(sync && { sync }),
            ttl: Math.floor(expiresAt / 1000),
            userId,
          }),
          TableName: table(),
        }),
      );
      return code;
    } catch (error) {
      if (!isConditionFailure(error) || attempt === MINT_ATTEMPTS) {
        throw error;
      }
    }
  }
};

/** The pointer swap returns the previous code, which is revoked, so a viewer holds one */
export const mintLinkCode = async (
  userId: string,
  service: ConnectionService,
  now = Date.now(),
  /** A manual-sync service's Sync now: the sync its link runs */
  sync?: SyncScope,
): Promise<LinkCode> => {
  const expiresAt = now + LINK_CODE_LIFETIME_MS;
  const code = await claimCode(userId, service, now, expiresAt, sync);
  const { Attributes } = await client.send(
    new PutItemCommand({
      Item: marshall({
        ...pointerKeyPlain(userId),
        code,
        expiresAt,
        ttl: Math.floor(expiresAt / 1000),
      }),
      ReturnValues: 'ALL_OLD',
      TableName: table(),
    }),
  );
  const previous = v.safeParse(
    PointerItemSchema,
    Attributes ? unmarshall(Attributes) : null,
  );
  if (previous.success && previous.output.code !== code) {
    await deleteOwnCode(previous.output.code, userId);
  }
  return { code, expiresAt };
};

/** Deletes the pointer only while it still names `code` (not a newer one) */
const pointerNaming = (code: string) => ({
  ConditionExpression: 'code = :code',
  ExpressionAttributeValues: marshall({ ':code': code }),
});

/**
 * With `code`, only while the viewer's live code is still that one: a card's
 * Cancel never revokes a newer code another card minted. Without, whatever
 * is live (account deletion).
 */
export const revokeLinkCode = async (
  userId: string,
  code?: string,
): Promise<void> => {
  let Attributes: Record<string, AttributeValue> | undefined;
  try {
    ({ Attributes } = await client.send(
      new DeleteItemCommand({
        ...(code && pointerNaming(code)),
        Key: pointerKey(userId),
        ReturnValues: 'ALL_OLD',
        TableName: table(),
      }),
    ));
  } catch (error) {
    if (isConditionFailure(error)) {
      return;
    }
    throw error;
  }
  const pointer = v.safeParse(
    PointerItemSchema,
    Attributes ? unmarshall(Attributes) : null,
  );
  if (pointer.success) {
    await deleteOwnCode(pointer.output.code, userId);
  }
};

/**
 * One conditional delete, so two simultaneous uses can't both win. Another
 * service's code, or one now someone else's (revoked and reissued while the
 * link read), is refused unspent, as an unknown code: nothing to probe.
 */
export const consumeLinkCode = async (
  code: string,
  service: ConnectionService,
  userId: string,
): Promise<LinkCodeOwner | null> => {
  let attributes: Record<string, unknown> | null;
  try {
    const { Attributes } = await client.send(
      new DeleteItemCommand({
        ConditionExpression:
          'attribute_exists(pk) AND expiresAt > :now AND service = :service AND userId = :userId',
        ExpressionAttributeValues: marshall({
          ':now': Date.now(),
          ':service': service,
          ':userId': userId,
        }),
        Key: codeKey(code),
        ReturnValues: 'ALL_OLD',
        TableName: table(),
      }),
    );
    attributes = Attributes ? unmarshall(Attributes) : null;
  } catch (error) {
    if (isConditionFailure(error)) {
      return null;
    }
    throw error;
  }
  const spent = v.safeParse(CodeItemSchema, attributes);
  if (!spent.success) {
    return null;
  }
  // The pointer goes too, unless a newer code already replaced it
  await writeIf(
    new DeleteItemCommand({
      ...pointerNaming(code),
      Key: pointerKey(userId),
      TableName: table(),
    }),
  );
  return { sync: spent.output.sync ?? null, userId };
};

const LiveCodeItemSchema = v.object({
  ...CodeItemSchema.entries,
  service: ConnectionServiceSchema,
});

/**
 * For the consent screen and the link's test read, without spending the
 * code. Read consistently; the same refusals as consumeLinkCode.
 */
export const peekLinkCode = async (
  code: string,
  service: ConnectionService,
  now = Date.now(),
): Promise<LinkCodeOwner | null> => {
  const { Item } = await client.send(
    new GetItemCommand({
      ConsistentRead: true,
      Key: codeKey(code),
      TableName: table(),
    }),
  );
  const item = v.safeParse(LiveCodeItemSchema, Item ? unmarshall(Item) : null);
  return item.success &&
    item.output.expiresAt > now &&
    item.output.service === service
    ? { sync: item.output.sync ?? null, userId: item.output.userId }
    : null;
};
