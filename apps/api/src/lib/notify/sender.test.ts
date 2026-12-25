import path from 'node:path';

import { type PushData, PushDataSchema } from '@tvseri.es/schemas';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import type { Message } from './plan';
import { createSender, notificationOf } from './sender';

/**
 * What a phone receives, held as `contract/push/<case>.json`: the app and
 * its service extension decode the same files in their own tests
 */
const CONTRACT = path.resolve(
  import.meta.dirname,
  '../../../../../contract/push',
);

const POSTER = 'https://image.tmdb.org/t/p/w300_and_h450_bestv2/p.jpg';

const message = (data: PushData, title: string, body: string): Message => ({
  data,
  expiresAt: Date.parse('2026-12-26T18:00:00Z'),
  id: 'series:1:2026-12-25',
  thread:
    data.open.screen === 'connection'
      ? 'syncs'
      : data.kind === 'followers'
        ? 'followers'
        : 'series',
  words: { body, title },
});

const CASES: Readonly<
  Record<string, Readonly<{ badge?: number; message: Message }>>
> = {
  episode: {
    message: message(
      {
        kind: 'episodes',
        open: { day: '2026-12-25', screen: 'calendar' },
        picture: POSTER,
      },
      'The Boys',
      'S05E06 is out. The next one is on December 31.',
    ),
  },
  finished: {
    message: message(
      {
        favourite: 136315,
        kind: 'finished',
        open: { screen: 'series', seriesId: 136315 },
        picture: POSTER,
      },
      'You finished The Bear',
      '46 episodes in 9 weeks.',
    ),
  },
  'first-sync': {
    message: message(
      { open: { screen: 'connection', service: 'netflix' } },
      'Netflix is in',
      '148 episodes, from Stranger Things to Wednesday.',
    ),
  },
  follower: {
    message: message(
      { kind: 'followers', open: { screen: 'member', username: 'mara' } },
      'mara follows you',
      'You both watch Severance and The Bear.',
    ),
  },
  followers: {
    message: message(
      { kind: 'followers', open: { screen: 'circle' } },
      'mara and juno follow you',
      '',
    ),
  },
  stopped: {
    badge: 1,
    message: message(
      { kind: 'syncs', open: { screen: 'connection', service: 'netflix' } },
      'Netflix signed you out',
      'What you watch there isn’t counted until you sign in again.',
    ),
  },
};

describe('what a phone receives', () => {
  it.each(Object.entries(CASES))('%s', async (name, { badge, message }) => {
    const payload = notificationOf('a1', message, badge).buildApnsOptions();
    v.parse(PushDataSchema, payload.message);
    expect(Buffer.byteLength(JSON.stringify(payload))).toBeLessThan(4096);
    await expect(`${JSON.stringify(payload, null, 2)}\n`).toMatchFileSnapshot(
      path.join(CONTRACT, `${name}.json`),
    );
  });

  it('is nothing without the push key', () => {
    expect(createSender()).toBeNull();
  });
});
