import { describe, expect, it } from 'vitest';

import { getListItems } from '@/lib/db/list';
import {
  applyPlacement,
  migratePlacement,
  type PlacementPlan,
  planPlacement,
} from '@/lib/db/list/migratePlacement';
import { getSeriesFacts } from '@/lib/seriesFacts';
import { db } from './db';
import { fakeShow } from './fixtures/tmdb';
import { listItem } from './library';
import { OTHER_USER_ID, USER_ID } from './seed';

const RUNNING = 1;
const ENDED = 2;
const NO_FACTS = 3;
const LEGACY = 4;
const OTHERS = 5;

const listRows = () =>
  db
    .dump('Lists')
    .filter((item) => String(item.sk).startsWith('LIST#'))
    .sort((a, b) => `${a.pk}${a.sk}`.localeCompare(`${b.pk}${b.sk}`));

/**
 * Two members' Finished: a running series, an ended one, one whose facts
 * were never stored, a running one written before `createdAt` and
 * `posterPath` existed, and the other member's running one. A running
 * series also waits in RESUMING_SOON.
 */
const setup = async () => {
  for (const id of [RUNNING, LEGACY, OTHERS]) {
    fakeShow({
      id,
      seasons: [{ airDate: '2024-01-01', episodes: 3 }],
      status: 'Returning Series',
    });
  }
  fakeShow({ id: ENDED, seasons: [{ airDate: '2020-01-01', episodes: 3 }] });
  await getSeriesFacts([RUNNING, ENDED, LEGACY, OTHERS]);
  const {
    createdAt: _,
    gsi2sk: __,
    posterPath: ___,
    ...legacy
  } = listItem(USER_ID, 'WATCHED', LEGACY);
  db.seed('Lists', [
    listItem(USER_ID, 'WATCHED', RUNNING, 300),
    listItem(USER_ID, 'RESUMING_SOON', RUNNING, 300),
    listItem(USER_ID, 'WATCHED', ENDED, 200),
    listItem(USER_ID, 'WATCHED', NO_FACTS, 100),
    { ...legacy, posterImage: 'https://image.tmdb.org/legacy.jpg' },
    listItem(OTHER_USER_ID, 'WATCHED', OTHERS, 400),
  ]);
};

const decisions = (plan: PlacementPlan) =>
  plan.rows.map(({ decision, seriesId, userId }) => ({
    decision,
    seriesId,
    userId,
  }));

describe('migratePlacement (the one-off move of caught-up running series to Up to date)', () => {
  it('a dry run plans each Finished series by whether it is over, per member, and writes nothing', async () => {
    await setup();
    const before = listRows();
    const report = await migratePlacement({ reverse: false, write: false });
    // members in id order, each one's series most recently finished first
    expect(decisions(report.plan)).toEqual([
      { decision: 'up-to-date', seriesId: RUNNING, userId: USER_ID },
      { decision: 'finished', seriesId: ENDED, userId: USER_ID },
      { decision: 'unknown', seriesId: NO_FACTS, userId: USER_ID },
      { decision: 'up-to-date', seriesId: LEGACY, userId: USER_ID },
      { decision: 'up-to-date', seriesId: OTHERS, userId: OTHER_USER_ID },
    ]);
    expect(report.plan.members).toEqual([
      {
        counts: { finished: 1, unknown: 1, 'up-to-date': 2 },
        total: 4,
        userId: USER_ID,
      },
      {
        counts: { 'up-to-date': 1 },
        total: 1,
        userId: OTHER_USER_ID,
      },
    ]);
    // what the detail prints: the facts and the date each decision read
    expect(report.plan.rows[0]).toMatchObject({
      createdAt: 300,
      nextAirDate: null,
      status: 'Returning Series',
      title: `Show ${RUNNING}`,
    });
    expect(report.written).toBe(0);
    expect(listRows()).toEqual(before);
  });

  it('moves each item whole, its date and title kept, and a second run writes nothing', async () => {
    await setup();
    const before = listRows();
    const report = await migratePlacement({ reverse: false, write: true });
    expect(report.written).toBe(3);

    const moved = listRows().find(
      (item) => item.sk === `LIST#UP_TO_DATE#ITEM#${RUNNING}`,
    );
    const original = before.find(
      (item) => item.sk === `LIST#WATCHED#ITEM#${RUNNING}`,
    );
    expect(moved).toEqual({
      ...original,
      gsi1pk: `LIST#${USER_ID}#UP_TO_DATE`,
      gsi2pk: `LIST#${USER_ID}#UP_TO_DATE`,
      sk: `LIST#UP_TO_DATE#ITEM#${RUNNING}`,
    });
    // the legacy row keeps its poster and gets no date
    expect(
      listRows().find((item) => item.sk === `LIST#UP_TO_DATE#ITEM#${LEGACY}`),
    ).toMatchObject({ posterImage: 'https://image.tmdb.org/legacy.jpg' });
    expect(
      listRows().find((item) => item.sk === `LIST#UP_TO_DATE#ITEM#${LEGACY}`),
    ).not.toHaveProperty('createdAt');
    // the over and the unknown stay Finished; RESUMING_SOON is left as it is
    expect(
      listRows()
        .filter((item) => item.pk === `USER#${USER_ID}`)
        .map((item) => item.sk),
    ).toEqual([
      `LIST#RESUMING_SOON#ITEM#${RUNNING}`,
      `LIST#UP_TO_DATE#ITEM#${RUNNING}`,
      `LIST#UP_TO_DATE#ITEM#${LEGACY}`,
      `LIST#WATCHED#ITEM#${ENDED}`,
      `LIST#WATCHED#ITEM#${NO_FACTS}`,
    ]);

    // the list's indexes find the moved items by date (a legacy row has
    // none, as it had none in Finished) and by title
    const byDate = await getListItems({
      listId: 'UP_TO_DATE',
      userId: USER_ID,
    });
    expect(byDate.items.map((item) => item.id)).toEqual([RUNNING]);
    const byTitle = await getListItems({
      listId: 'UP_TO_DATE',
      options: { sortBy: 'title', sortDirection: 'asc' },
      userId: USER_ID,
    });
    expect(byTitle.items.map((item) => item.id)).toEqual([RUNNING, LEGACY]);

    const again = await migratePlacement({ reverse: false, write: true });
    expect(again.written).toBe(0);
  });

  it('a mark between the plan and the write wins: that series is left as the mark put it', async () => {
    await setup();
    const plan = await planPlacement({ reverse: false });
    // the stream re-puts the item with a new date meanwhile
    db.seed('Lists', [listItem(USER_ID, 'WATCHED', RUNNING, 999)]);
    expect(await applyPlacement(plan)).toBe(2);
    expect(
      listRows().find((item) => item.sk === `LIST#WATCHED#ITEM#${RUNNING}`),
    ).toMatchObject({ createdAt: 999 });
    expect(
      listRows().some((item) => item.sk === `LIST#UP_TO_DATE#ITEM#${RUNNING}`),
    ).toBe(false);
  });

  it('leaves a series already placed in Up to date and says so', async () => {
    await setup();
    db.seed('Lists', [listItem(USER_ID, 'UP_TO_DATE', RUNNING, 500)]);
    const report = await migratePlacement({
      reverse: false,
      userId: USER_ID,
      write: true,
    });
    expect(
      report.plan.rows.find((row) => row.seriesId === RUNNING)?.decision,
    ).toBe('placed');
    expect(report.written).toBe(1);
    expect(
      listRows().find((item) => item.sk === `LIST#UP_TO_DATE#ITEM#${RUNNING}`),
    ).toMatchObject({ createdAt: 500 });
  });

  it('runs one member alone', async () => {
    await setup();
    const report = await migratePlacement({
      reverse: false,
      userId: OTHER_USER_ID,
      write: true,
    });
    expect(decisions(report.plan)).toEqual([
      { decision: 'up-to-date', seriesId: OTHERS, userId: OTHER_USER_ID },
    ]);
    expect(report.written).toBe(1);
    expect(
      listRows().some((item) => item.sk === `LIST#WATCHED#ITEM#${RUNNING}`),
    ).toBe(true);
  });

  it('the reverse puts every Up to date item back in Finished as it was', async () => {
    await setup();
    const before = listRows();
    await migratePlacement({ reverse: false, write: true });
    const report = await migratePlacement({ reverse: true, write: true });
    expect(report.written).toBe(3);
    expect(listRows()).toEqual(before);
  });

  it('the reverse drops Up to date where the series has moved on since', async () => {
    await setup();
    await migratePlacement({ reverse: false, write: true });
    // a new episode: the nightly job moved it to In progress, and an
    // organic Up to date item of a series already Finished again
    db.seed('Lists', [
      listItem(OTHER_USER_ID, 'IN_PROGRESS', OTHERS, 600),
      listItem(USER_ID, 'WATCHED', RUNNING, 700),
    ]);
    const report = await migratePlacement({ reverse: true, write: true });
    expect(decisions(report.plan)).toEqual([
      { decision: 'drop', seriesId: RUNNING, userId: USER_ID },
      { decision: 'finished', seriesId: LEGACY, userId: USER_ID },
      { decision: 'drop', seriesId: OTHERS, userId: OTHER_USER_ID },
    ]);
    expect(report.written).toBe(3);
    expect(
      listRows().filter((item) =>
        String(item.sk).startsWith('LIST#UP_TO_DATE'),
      ),
    ).toEqual([]);
    expect(
      listRows().find((item) => item.sk === `LIST#WATCHED#ITEM#${RUNNING}`),
    ).toMatchObject({ createdAt: 700 });
  });
});
