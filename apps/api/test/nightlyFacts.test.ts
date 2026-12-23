import type { SQSEvent } from 'aws-lambda';
import { describe, expect, it, vi } from 'vitest';

import { handler } from '@/lambdas/validateWatchedStatusQueue';
import { runWithDeadline } from '@/lib/deadline';
import { getSeriesFacts, refreshSeriesFacts } from '@/lib/seriesFacts';
import { db } from './db';
import { timeToSettle } from './fakeClock';
import {
  onTmdb,
  requestedUrls,
  resetRequests,
  setUpstreamConditions,
} from './fakeHttp';
import { fakeShow } from './fixtures/tmdb';
import { lambdaContext } from './lambdaContext';
import { episodes, listItem, seedWatched } from './library';
import { seedUser, USER_ID } from './seed';

const HOUR = 60 * 60 * 1000;
const NIGHT = Date.UTC(2026, 10, 10, 3);

const show = (id: number, name = `Show ${id}`) =>
  fakeShow({
    id,
    name,
    seasons: [{ airDate: '2019-05-06', episodes: 5 }],
    status: 'Returning Series',
  });

const readFromTmdb = () =>
  requestedUrls()
    .map((url) => /^\/3\/tv\/(\d+)$/.exec(url.pathname)?.[1])
    .filter((id) => id !== undefined)
    .map(Number);

const storedTitle = (id: number) => {
  const row = db
    .dump('Cache')
    .find((item) => item.pk === `CACHE#series-facts:v1:${id}`);
  return row && (JSON.parse(String(row.value)) as { title: string }).title;
};

/** Facts stored `age` before the night, renamed at TMDB since */
const seedFacts = async (id: number, age: number) => {
  vi.setSystemTime(NIGHT - age);
  show(id);
  await getSeriesFacts([id]);
  show(id, `Renamed ${id}`);
};

const runNight = () =>
  handler(
    {
      Records: [{ body: JSON.stringify({ id: USER_ID }), messageId: 'm0' }],
    } as unknown as SQSEvent,
    lambdaContext(),
  );

describe('the nightly job refreshes the facts of followed series', () => {
  it('reads every followed series again, and works out watching now from what it read', async () => {
    vi.useFakeTimers({ now: NIGHT, toFake: ['Date'] });
    seedUser();
    const [inProgress, upToDate, watchlist, unfollowed] = [
      9101, 9102, 9103, 9104,
    ] as const;
    for (const id of [inProgress, upToDate, watchlist, unfollowed]) {
      await seedFacts(id, 20 * HOUR);
    }
    seedWatched(USER_ID, inProgress, episodes(1, 1, 2), '2026-11-01T20:00:00Z');
    seedWatched(USER_ID, upToDate, episodes(1, 1, 5), '2026-11-01T20:00:00Z');
    db.seed('Lists', [
      listItem(USER_ID, 'IN_PROGRESS', inProgress, 1),
      listItem(USER_ID, 'UP_TO_DATE', upToDate, 2),
      listItem(USER_ID, 'WATCHLIST', watchlist, 3),
    ]);
    vi.setSystemTime(NIGHT);

    expect(await runNight()).toEqual({ batchItemFailures: [] });

    expect([inProgress, upToDate, watchlist].map(storedTitle)).toEqual([
      'Renamed 9101',
      'Renamed 9102',
      'Renamed 9103',
    ]);
    expect(storedTitle(unfollowed)).toBe('Show 9104');
    const watching = db
      .dump('Users')
      .concat(db.dump('Lists'), db.dump('Watched'))
      .filter((row) => JSON.stringify(row).includes('Renamed 9101'));
    expect(watching.length).toBeGreaterThan(0);
  });
});

describe('refreshSeriesFacts', () => {
  const until = NIGHT + 20_000;

  it('leaves facts read in the last 12 hours alone, and reads the oldest first', async () => {
    vi.useFakeTimers({ now: NIGHT, toFake: ['Date'] });
    await seedFacts(1, 11 * HOUR);
    await seedFacts(2, 13 * HOUR);
    await seedFacts(3, 40 * HOUR);
    vi.setSystemTime(NIGHT);
    resetRequests();

    await refreshSeriesFacts([1, 2, 3], until);

    expect(readFromTmdb()).toEqual([3, 2]);
  });

  it('starts nothing past its time, and the rest keep what they had', async () => {
    vi.useFakeTimers({ now: NIGHT, toFake: ['Date'] });
    await seedFacts(1, 20 * HOUR);
    vi.setSystemTime(NIGHT);
    resetRequests();

    await refreshSeriesFacts([1], NIGHT);

    expect(readFromTmdb()).toEqual([]);
    expect(storedTitle(1)).toBe('Show 1');
  });

  it('stops at once when TMDB refuses us, without failing the job', async () => {
    vi.useFakeTimers({ now: NIGHT, toFake: ['Date'] });
    const ids = Array.from({ length: 40 }, (_, index) => 200 + index);
    for (const id of ids) {
      await seedFacts(id, 20 * HOUR);
      onTmdb(`/tv/${id}`, {}, { status: 429 });
    }
    vi.setSystemTime(NIGHT);
    resetRequests();

    await refreshSeriesFacts(ids, until);

    // What was in flight at the first refusal, not all 40
    expect(readFromTmdb().length).toBeLessThanOrEqual(8);
    expect(storedTitle(200)).toBe('Show 200');
  });
});

describe('a refresh cut off after the answer', () => {
  const warnings = (warn: { mock: { calls: unknown[][] } }) =>
    warn.mock.calls.map(([line]) => String(line));

  it('is not logged: the visitor had the stored facts', async () => {
    vi.useFakeTimers({
      now: NIGHT,
      toFake: ['setTimeout', 'clearTimeout', 'Date'],
    });
    show(1);
    await getSeriesFacts([1]);
    vi.setSystemTime(NIGHT + 48 * HOUR);
    setUpstreamConditions({ latencyMs: 60_000 });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    const { value: facts } = await timeToSettle(
      () => runWithDeadline(8000, () => getSeriesFacts([1]), 9000),
      15_000,
    );

    expect(facts.get(1)?.title).toBe('Show 1');
    expect(warnings(warn)).toEqual([]);
  });

  it('a failure the answer waited for still is', async () => {
    vi.useFakeTimers({
      now: NIGHT,
      toFake: ['setTimeout', 'clearTimeout', 'Date'],
    });
    show(2);
    setUpstreamConditions({ latencyMs: 60_000 });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    await timeToSettle(
      () => runWithDeadline(8000, () => getSeriesFacts([2]), 9000),
      30_000,
    );

    expect(warnings(warn).join()).toContain('Series facts fetch failed for 2');
  });
});
