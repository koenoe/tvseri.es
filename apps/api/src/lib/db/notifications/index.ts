import { createHash } from 'node:crypto';
import {
  DeleteItemCommand,
  GetItemCommand,
  PutItemCommand,
  TransactWriteItemsCommand,
  UpdateItemCommand,
} from '@aws-sdk/client-dynamodb';
import { marshall, unmarshall } from '@aws-sdk/util-dynamodb';
import {
  NOTIFICATION_KINDS,
  type NotificationKind,
  type RegisterDevice,
} from '@tvseri.es/schemas';
import { DAY_MS, userKey } from '@tvseri.es/utils';
import { Resource } from 'sst';

import client from '@/lib/db/client';
import { transactIf, writeIf } from '@/lib/db/conditional';
import { queryAll } from '@/lib/db/query';
import type { NotifyEvent } from '@/lib/notify/events';
import { nothingTold, type Told } from '@/lib/notify/plan';

const table = () => Resource.Notifications.name;

const MEMBER = 'MEMBER';
const TOLD = 'TOLD';
const DEVICE_PREFIX = 'DEVICE#';
const EVENT_PREFIX = 'EVENT#';
const ON = 'ON';

/** A phone the app wasn't opened on for this long is forgotten */
const DEVICE_LIFE_MS = 120 * DAY_MS;
/** A phone registers at every launch: written again once a day at most */
const DEVICE_FRESH_MS = DAY_MS;
/** How long an event is remembered, so it is never told twice */
const EVENT_LIFE_MS = 90 * DAY_MS;

const ttlAt = (at: number) => Math.floor(at / 1000);
const iso = (at: number) => new Date(at).toISOString();

const memberKey = (userId: string) =>
  marshall({ pk: userKey(userId), sk: MEMBER });

const hashOf = (token: string) =>
  createHash('sha256').update(token).digest('hex');
const deviceKey = (userId: string, hash: string) =>
  marshall({ pk: userKey(userId), sk: `${DEVICE_PREFIX}${hash}` });
const tokenKey = (hash: string) =>
  marshall({ pk: `TOKEN#${hash}`, sk: 'TOKEN' });

export type Device = Readonly<{
  environment: RegisterDevice['environment'];
  token: string;
  updatedAt: number;
}>;

export type StoredEvent = Readonly<{
  at: number;
  event: NotifyEvent;
  sk: string;
}>;

export type StoredMember = Readonly<{
  devices: ReadonlyArray<Device>;
  /** Not told yet, oldest first */
  events: ReadonlyArray<StoredEvent>;
  /** When the clock looks at them next; null without a phone */
  nextAt: string | null;
  off: ReadonlySet<NotificationKind>;
  /** The last 9:00 or 18:00 looked at (epoch ms) */
  servedAt: number;
  since: number;
  told: Told;
  zone: string;
}>;

type Row = Readonly<Record<string, unknown> & { sk: string }>;

/** Everything about one member: one Query of a few KB */
export const readMember = async (
  userId: string,
  now: number,
): Promise<StoredMember> => {
  const rows = await queryAll<Row>({
    ConsistentRead: true,
    ExpressionAttributeValues: marshall({ ':pk': userKey(userId) }),
    KeyConditionExpression: 'pk = :pk',
    TableName: table(),
  });
  const member = rows.find((row) => row.sk === MEMBER);
  const told = rows.find((row) => row.sk === TOLD);
  const off = member?.off instanceof Set ? member.off : new Set();
  const since = typeof member?.since === 'number' ? member.since : now;
  return {
    devices: rows
      .filter((row) => row.sk.startsWith(DEVICE_PREFIX))
      .map((row) => row as unknown as Device),
    events: rows
      .filter(
        (row) => row.sk.startsWith(EVENT_PREFIX) && row.sentAt === undefined,
      )
      .map((row) => row as unknown as StoredEvent)
      .sort((a, b) => a.at - b.at),
    nextAt: typeof member?.nextAt === 'string' ? member.nextAt : null,
    off: new Set(NOTIFICATION_KINDS.filter((kind) => off.has(kind))),
    servedAt: typeof told?.servedAt === 'number' ? told.servedAt : since,
    since,
    told: { ...nothingTold(since), ...(told?.told as Partial<Told>) },
    zone: typeof member?.zone === 'string' ? member.zone : 'UTC',
  };
};

// ── Phones ──────────────────────────────────────────────────────────────

/**
 * This phone is this member's now, whoever's it was: a phone tells only who
 * is signed in on it. Turning it on starts from what is known now
 * (`since`), and the clock works the rest out at its next minute.
 */
export const registerDevice = async (
  userId: string,
  { environment, timeZone, token }: RegisterDevice,
  now: number,
): Promise<void> => {
  const hash = hashOf(token);
  const [{ Item: owner }, { Item: known }, { Item: member }] =
    await Promise.all([
      client.send(
        new GetItemCommand({ Key: tokenKey(hash), TableName: table() }),
      ),
      client.send(
        new GetItemCommand({
          Key: deviceKey(userId, hash),
          TableName: table(),
        }),
      ),
      client.send(
        new GetItemCommand({ Key: memberKey(userId), TableName: table() }),
      ),
    ]);
  const ownerId = owner && (unmarshall(owner).userId as string);
  const device = known && (unmarshall(known) as Device);
  const { onPk, zone } = member ? unmarshall(member) : {};
  const isSettled = onPk === ON && zone === timeZone;
  if (
    isSettled &&
    ownerId === userId &&
    device?.environment === environment &&
    now - device.updatedAt < DEVICE_FRESH_MS
  ) {
    return;
  }
  const ttl = ttlAt(now + DEVICE_LIFE_MS);
  await client.send(
    new TransactWriteItemsCommand({
      TransactItems: [
        {
          Put: {
            Item: {
              ...deviceKey(userId, hash),
              ...marshall({ environment, token, ttl, updatedAt: now }),
            },
            TableName: table(),
          },
        },
        {
          Put: {
            Item: { ...tokenKey(hash), ...marshall({ ttl, userId }) },
            TableName: table(),
          },
        },
        ...(ownerId && ownerId !== userId
          ? [
              {
                Delete: { Key: deviceKey(ownerId, hash), TableName: table() },
              },
            ]
          : []),
        ...(isSettled
          ? []
          : [
              {
                Update: {
                  ExpressionAttributeNames: { '#zone': 'zone' },
                  ExpressionAttributeValues: marshall({
                    ':now': iso(now),
                    ':on': ON,
                    ':since': now,
                    ':zone': timeZone,
                  }),
                  Key: memberKey(userId),
                  TableName: table(),
                  // Turned on again: what happened in between is no news
                  UpdateExpression: `SET #zone = :zone, nextAt = :now, onPk = :on, since = ${
                    onPk === ON ? 'if_not_exists(since, :since)' : ':since'
                  }`,
                },
              },
            ]),
      ],
    }),
  );
};

/** Nobody to tell: off the clock until a phone registers again */
export const turnOff = (userId: string, seenNextAt: string | null) =>
  writeIf(
    new UpdateItemCommand({
      // A phone that registered meanwhile set a new moment
      ConditionExpression: 'nextAt = :seen',
      ExpressionAttributeValues: marshall({ ':seen': seenNextAt ?? '' }),
      Key: memberKey(userId),
      TableName: table(),
      UpdateExpression: 'REMOVE onPk, nextAt',
    }),
  );

/**
 * Signed out on it, notifications off in iOS, or Apple says the app is gone.
 * The clock takes a member without phones off by itself.
 */
export const removeDevice = async (
  userId: string,
  token: string,
): Promise<void> => {
  const hash = hashOf(token);
  await Promise.all([
    client.send(
      new DeleteItemCommand({
        Key: deviceKey(userId, hash),
        TableName: table(),
      }),
    ),
    writeIf(
      new DeleteItemCommand({
        // Another member's by now
        ConditionExpression: 'userId = :userId',
        ExpressionAttributeValues: marshall({ ':userId': userId }),
        Key: tokenKey(hash),
        TableName: table(),
      }),
    ),
  ]);
};

/** Every key a deleted account leaves here, its phones' pointers too */
export const notificationKeysOf = async (userId: string) => {
  const rows = await queryAll<Row>({
    ExpressionAttributeValues: marshall({ ':pk': userKey(userId) }),
    KeyConditionExpression: 'pk = :pk',
    ProjectionExpression: 'sk',
    TableName: table(),
  });
  return rows.flatMap(({ sk }) => [
    ...(sk.startsWith(DEVICE_PREFIX)
      ? [tokenKey(sk.slice(DEVICE_PREFIX.length))]
      : []),
    marshall({ pk: userKey(userId), sk }),
  ]);
};

// ── What they stopped ───────────────────────────────────────────────────

export const setKind = async (
  userId: string,
  kind: NotificationKind,
  on: boolean,
): Promise<void> => {
  await client.send(
    new UpdateItemCommand({
      ExpressionAttributeNames: { '#off': 'off' },
      ExpressionAttributeValues: marshall({ ':kind': new Set([kind]) }),
      Key: memberKey(userId),
      TableName: table(),
      UpdateExpression: `${on ? 'DELETE' : 'ADD'} #off :kind`,
    }),
  );
};

// ── Events ──────────────────────────────────────────────────────────────

/**
 * Keeps something to tell and has the clock look within the minute: both or
 * neither, and nothing for a member without a phone. False when they can't be
 * told, or were already (`subject` names it: a follower who unfollows and
 * follows again is told once).
 */
export const addEvent = async (
  userId: string,
  subject: string,
  event: NotifyEvent,
  now: number,
): Promise<boolean> => {
  const refused = await transactIf(
    new TransactWriteItemsCommand({
      TransactItems: [
        {
          Put: {
            ConditionExpression: 'attribute_not_exists(pk)',
            Item: marshall({
              at: now,
              event,
              pk: userKey(userId),
              sk: `${EVENT_PREFIX}${event.kind}#${subject}`,
              ttl: ttlAt(now + EVENT_LIFE_MS),
            }),
            TableName: table(),
          },
        },
        {
          Update: {
            ConditionExpression: 'onPk = :on',
            ExpressionAttributeValues: marshall({
              ':now': iso(now),
              ':on': ON,
            }),
            Key: memberKey(userId),
            TableName: table(),
            UpdateExpression: 'SET nextAt = :now',
          },
        },
      ],
    }),
  );
  return refused === null;
};

/** Marked before it is sent: twice is worse than lost */
export const takeEvent = (
  userId: string,
  sk: string,
  now: number,
): Promise<boolean> =>
  writeIf(
    new UpdateItemCommand({
      ConditionExpression:
        'attribute_exists(pk) AND attribute_not_exists(sentAt)',
      ExpressionAttributeValues: marshall({ ':now': now }),
      Key: marshall({ pk: userKey(userId), sk }),
      TableName: table(),
      UpdateExpression: 'SET sentAt = :now',
    }),
  );

// ── The clock ───────────────────────────────────────────────────────────

/** The members to look at by now, the longest due first */
export const dueMembers = async (
  now: number,
): Promise<ReadonlyArray<Readonly<{ nextAt: string; userId: string }>>> =>
  (
    await queryAll<Readonly<{ nextAt: string; pk: string }>>({
      ExpressionAttributeValues: marshall({ ':now': iso(now), ':on': ON }),
      IndexName: 'due',
      KeyConditionExpression: 'onPk = :on AND nextAt <= :now',
      TableName: table(),
    })
  ).map(({ nextAt, pk }) => ({ nextAt, userId: pk.slice('USER#'.length) }));

/**
 * Moves a member's moment, if nobody else did since it was read: to a lease
 * while one run looks at them (a run that dies is taken over when it is
 * past), then to when to look next. False: another run has them, or
 * something happened meanwhile and they are due again.
 */
export const moveNextAt = (
  userId: string,
  from: string,
  to: number,
): Promise<boolean> =>
  writeIf(
    new UpdateItemCommand({
      ConditionExpression: 'nextAt = :from AND onPk = :on',
      ExpressionAttributeValues: marshall({
        ':from': from,
        ':on': ON,
        ':to': iso(to),
      }),
      Key: memberKey(userId),
      TableName: table(),
      UpdateExpression: 'SET nextAt = :to',
    }),
  );

/** One run serves a slot: written before anything goes out */
export const takeSlot = (
  userId: string,
  servedAt: number,
  told: Told,
): Promise<boolean> =>
  writeIf(
    new PutItemCommand({
      ConditionExpression:
        'attribute_not_exists(servedAt) OR servedAt < :servedAt',
      ExpressionAttributeValues: marshall({ ':servedAt': servedAt }),
      Item: marshall(
        { pk: userKey(userId), servedAt, sk: TOLD, told },
        { removeUndefinedValues: true },
      ),
      TableName: table(),
    }),
  );
