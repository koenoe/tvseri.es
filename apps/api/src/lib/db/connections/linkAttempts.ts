import { createHash } from 'node:crypto';
import { UpdateItemCommand } from '@aws-sdk/client-dynamodb';
import { marshall } from '@aws-sdk/util-dynamodb';
import { ipNetwork } from '@tvseri.es/utils';
import { Resource } from 'sst';

import client from '../client';
import { takeBelowCap } from '../conditional';

/**
 * Link attempts as atomic hourly counters, as the auth server counts wrong
 * sign-in codes, so every Lambda instance sees the same count. One for
 * everyone and one per hashed client address. A slot is reserved before a
 * code is tried, so a parallel burst can't all slip past a read; a right code
 * gives it back, so only wrong codes count.
 */

const WINDOW_MS = 60 * 60 * 1000;

/**
 * Four-digit codes live five minutes: 100 guesses an hour is about 8 in a
 * code's life, about a 0.1% chance per live code. A sprayer can use it up
 * and hold linking back for everyone until the hour turns (accepted).
 */
const MAX_FAILURES_PER_HOUR = 100;

/** One address: room for a viewer's typos, not for a guessing run */
const MAX_ADDRESS_FAILURES_PER_HOUR = 10;

/**
 * One member linking with their own token (the app): the same room as an
 * address, for failed reads, as a member has no code to guess. Not counted
 * against everyone's limit, which guards the codes
 */
const MAX_MEMBER_FAILURES_PER_HOUR = MAX_ADDRESS_FAILURES_PER_HOUR;

const table = () => Resource.Connections.name;

const windowOf = (now: number) => Math.floor(now / WINDOW_MS);

/**
 * The address's network (an IPv6 address by its /48; `ipNetwork`), or the
 * raw value when it isn't an IP address. A plain SHA-256, which brute force
 * over IPv4 reverses: acceptable, as the counters die with the hour's TTL
 * and stay in DynamoDB.
 */
const addressKey = (address: string) =>
  createHash('sha256')
    .update(ipNetwork(address) ?? address.trim().toLowerCase())
    .digest('base64url')
    .slice(0, 22);

type Counter = Readonly<{
  key: Readonly<{ pk: string; sk: string }>;
  max: number;
}>;

/** The address first, so a limited address never takes a global slot */
const countersOf = (address: string | null, now: number): Counter[] => {
  const window = windowOf(now);
  return [
    ...(address
      ? [
          {
            key: {
              pk: `LINKFAIL#ADDR#${addressKey(address)}#${window}`,
              sk: 'LINKFAIL',
            },
            max: MAX_ADDRESS_FAILURES_PER_HOUR,
          },
        ]
      : []),
    {
      key: { pk: `LINKFAIL#ALL#${window}`, sk: 'LINKFAIL' },
      max: MAX_FAILURES_PER_HOUR,
    },
  ];
};

const reserveOne = ({ key, max }: Counter, ttl: number) =>
  takeBelowCap({
    attributes: { count: 'n', expiry: 'ttl' },
    cap: max,
    expiresAt: ttl,
    key: marshall(key),
    table: table(),
  });

const releaseAll = (counters: ReadonlyArray<Counter>) =>
  Promise.all(
    counters.map(({ key }) =>
      client.send(
        new UpdateItemCommand({
          ExpressionAttributeNames: { '#n': 'n' },
          ExpressionAttributeValues: marshall({ ':minusOne': -1 }),
          Key: marshall(key),
          TableName: table(),
          UpdateExpression: 'ADD #n :minusOne',
        }),
      ),
    ),
  );

export type LinkAttempt = Readonly<{
  /** For a right code: the attempt doesn't count */
  release: () => Promise<unknown>;
}>;

/** Each counter in turn; one at its cap gives back those taken before it */
const reserve = async (
  counters: ReadonlyArray<Counter>,
  now: number,
): Promise<LinkAttempt | null> => {
  const ttl = Math.floor(((windowOf(now) + 2) * WINDOW_MS) / 1000);
  const reserved: Counter[] = [];
  for (const counter of counters) {
    if (!(await reserveOne(counter, ttl))) {
      await releaseAll(reserved);
      return null;
    }
    reserved.push(counter);
  }
  return { release: () => releaseAll(reserved) };
};

/**
 * Null when a limit is reached: nothing is reserved then, and no code may be
 * tried. The same keys are released, so an hour turning meanwhile can't
 * push a new hour's counter below zero.
 */
export const reserveLinkAttempt = (
  address: string | null,
  now = Date.now(),
): Promise<LinkAttempt | null> => reserve(countersOf(address, now), now);

/**
 * A member's own link (`POST /me/connections/:service/link`), keyed by the
 * member: a link that works gives its slot back, so only failed reads count
 */
export const reserveMemberLinkAttempt = (
  userId: string,
  now = Date.now(),
): Promise<LinkAttempt | null> =>
  reserve(
    [
      {
        key: {
          pk: `LINKFAIL#USER#${userId}#${windowOf(now)}`,
          sk: 'LINKFAIL',
        },
        max: MAX_MEMBER_FAILURES_PER_HOUR,
      },
    ],
    now,
  );
