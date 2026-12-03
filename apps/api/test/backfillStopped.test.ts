import { describe, expect, it } from 'vitest';

import { backfillStopped } from '@/lib/db/prefs/backfillStopped';
import { db } from './db';
import { seedWatched } from './library';
import { OTHER_USER_ID, USER_ID } from './seed';

const JUN = '2025-06-14T20:00:00Z';

const pref = (userId: string, seriesId: number, rest: object) => ({
  pk: `USER#${userId}`,
  seriesId,
  sk: `PREF#SERIES#${seriesId}`,
  ...rest,
});

const prefsRows = () =>
  db
    .dump('Lists')
    .filter((item) => String(item.sk).startsWith('PREF#'))
    .map(({ paused, pk, sk, stoppedAt }) => ({ paused, pk, sk, stoppedAt }))
    .sort((a, b) => `${a.pk}${a.sk}`.localeCompare(`${b.pk}${b.sk}`));

/** Two members' hides (one with nothing regular watched), a stop and a Keep */
const setup = () => {
  db.seed('Lists', [
    pref(USER_ID, 1, { paused: 'hide', pausedAt: 5 }),
    pref(USER_ID, 2, { paused: 'hide', pausedAt: 6 }),
    pref(OTHER_USER_ID, 3, { paused: 'hide', pausedAt: 7 }),
    pref(USER_ID, 4, {
      paused: 'stop',
      pausedAt: 8,
      stoppedAt: { at: 8, code: 'S01E01' },
    }),
    pref(USER_ID, 5, { paused: 'keep', pausedAt: 9 }),
  ]);
  seedWatched(
    USER_ID,
    1,
    [
      [0, 1],
      [1, 1],
      [1, 2],
    ],
    JUN,
  );
  seedWatched(OTHER_USER_ID, 3, [[2, 4]], JUN);
};

const PLAN = [
  {
    seriesId: 1,
    stoppedAt: { at: Date.parse(JUN) + 2000, code: 'S01E02' },
    userId: USER_ID,
  },
  // nothing regular watched: renamed, no place
  { seriesId: 2, stoppedAt: null, userId: USER_ID },
  {
    seriesId: 3,
    stoppedAt: { at: Date.parse(JUN), code: 'S02E04' },
    userId: OTHER_USER_ID,
  },
];

describe('backfillStopped (the one-off rename of Hide to Stopped)', () => {
  it('a dry run plans every hide, placed by its last watch, and writes nothing', async () => {
    setup();
    const before = prefsRows();
    const plan = await backfillStopped({ write: false });
    console.info('backfillStopped dry run', JSON.stringify(plan, null, 2));
    expect(plan).toEqual({ rows: PLAN, written: 0 });
    expect(prefsRows()).toEqual(before);
  });

  it('writes each hide as a stop with its place; stops and Keeps are left alone', async () => {
    setup();
    expect(await backfillStopped({ write: true })).toEqual({
      rows: PLAN,
      written: 3,
    });
    expect(prefsRows()).toEqual([
      expect.objectContaining({
        paused: 'stop',
        stoppedAt: PLAN[0]!.stoppedAt,
      }),
      {
        paused: 'stop',
        pk: `USER#${USER_ID}`,
        sk: 'PREF#SERIES#2',
        stoppedAt: undefined,
      },
      expect.objectContaining({
        paused: 'stop',
        stoppedAt: { at: 8, code: 'S01E01' },
      }),
      expect.objectContaining({ paused: 'keep' }),
      expect.objectContaining({
        paused: 'stop',
        stoppedAt: PLAN[2]!.stoppedAt,
      }),
    ]);
  });

  it('is idempotent: a second run finds nothing', async () => {
    setup();
    await backfillStopped({ write: true });
    expect(await backfillStopped({ write: true })).toEqual({
      rows: [],
      written: 0,
    });
  });
});
