import { TransactionCanceledException } from '@aws-sdk/client-dynamodb';
import { describe, expect, it, vi } from 'vitest';

import { moveListItems } from '@/lib/db/list';

import { db } from './db';
import { USER_ID } from './seed';

/**
 * A move written from an earlier read answers false only when the lists
 * changed since: a cancellation for any other reason must not read as that
 * and be skipped for good.
 */

const moveToWatched = () =>
  moveListItems({
    id: 1,
    put: {
      createdAt: 1,
      id: 1,
      listId: 'WATCHED',
      posterPath: '/1.jpg',
      read: null,
      slug: 'show-one',
      status: 'Ended',
      title: 'Show One',
    },
    remove: [{ listId: 'IN_PROGRESS', read: null }],
    userId: USER_ID,
  });

const cancelled = (code: string) =>
  new TransactionCanceledException({
    $metadata: {},
    CancellationReasons: [{ Code: code }, { Code: 'None' }],
    message: 'Transaction cancelled',
  });

describe('moveListItems', () => {
  it('moves when the lists are as read', async () => {
    expect(await moveToWatched()).toBe(true);
  });

  it('answers false when the lists changed since the read', async () => {
    vi.spyOn(db, 'send').mockRejectedValueOnce(
      cancelled('ConditionalCheckFailed'),
    );
    expect(await moveToWatched()).toBe(false);
  });

  it.each(['TransactionConflict', 'ThrottlingError'])(
    'throws on a %s, so the caller retries',
    async (code) => {
      vi.spyOn(db, 'send').mockRejectedValueOnce(cancelled(code));
      await expect(moveToWatched()).rejects.toBeInstanceOf(
        TransactionCanceledException,
      );
    },
  );
});
