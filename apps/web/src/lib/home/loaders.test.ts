import { HOME_BUILDS_VERSION } from '@tvseri.es/constants';
import type { NewRelease, Premiere, TvSeries } from '@tvseri.es/schemas';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { testWall } from './bingeWall/testWalls';

const cacheLife = vi.fn();
vi.mock('next/cache', () => ({ cacheLife, cacheTag: vi.fn() }));

class ApiError extends Error {
  readonly status: number;
  constructor(status: number) {
    super(`API ${status}`);
    this.status = status;
  }
}

/** The API by path: a value, or an Error to throw */
let replies: Record<string, unknown> = {};
const apiFetch = vi.fn(async (path: string) => {
  const reply = replies[path];
  if (reply instanceof Error) {
    throw reply;
  }
  return reply;
});
vi.mock('@/lib/api/client', () => ({
  ApiError,
  apiFetch,
  isUpstreamFailure: (error: unknown) =>
    error instanceof ApiError && (error.status === 0 || error.status >= 500),
}));

const { getSharedRows, getStills, getStillsSlot, getWhatsOn } = await import(
  './loaders'
);

const ids = (
  row:
    | ReadonlyArray<Readonly<{ id: number }>>
    | Readonly<{ unavailable: true }>,
) => (Array.isArray(row) ? row.map((item) => item.id) : row);

const show = (id: number) =>
  ({
    backdropImage: 'b',
    id,
    posterImage: 'p',
    title: `Show ${id}`,
  }) as TvSeries;

const premiere = (id: number, date: string): Premiere => ({
  date,
  daysAway: 99,
  isBig: false,
  kind: 'season-premiere',
  release: 'weekly',
  seasonNumber: 2,
  series: show(id),
});

const season = (id: number, stills = 1) => ({
  series: show(id),
  stills: Array.from({ length: stills }, () => ({})),
});

const DAY = '2026-11-12';

beforeEach(() => {
  replies = {
    '/collection/most-popular-this-month': [show(1), show(2), show(3)],
    '/collection/top-rated': [show(4), show(5)],
    '/collection/trending': [show(1)],
    '/home/binge-wall': {
      date: DAY,
      walls: [
        testWall('tonight', [1, 201, 202, 203]),
        testWall('weekend', [4, 211, 212, 213]),
      ],
    },
    '/home/new-this-week': { date: DAY, items: [] },
    '/home/stills': { date: DAY, picks: [season(1), season(9)] },
    '/home/whats-on': {
      channels: [
        {
          network: { id: 1, logo: '', logoKind: 'icon', name: 'N' },
          series: show(11),
        },
      ],
      date: DAY,
    },
    '/premieres': {
      countdown: { isDue: false, items: [] },
      date: '2026-11-11',
      items: [
        premiere(10, '2026-11-11'),
        premiere(11, '2026-11-13'),
        premiere(12, '2026-11-20'),
      ],
    },
  };
  cacheLife.mockClear();
});

describe('the signed-out page: no show twice', () => {
  it('each row skips the shows of the rows above it, in page order', async () => {
    const rows = await getSharedRows(DAY);
    expect(ids(rows.spotlight)).toEqual([1]);
    // Top Picks gives way to the spotlight
    expect(ids(rows.topPicks)).toEqual([2, 3]);
    expect(ids(rows.pick)).toEqual(expect.arrayContaining([4, 5]));
    // the spotlight draws the day's season's series: the spare takes the slot
    expect(rows.stills).toMatchObject({
      kind: 'stills',
      pick: { series: { id: 9 } },
    });
  });

  it('Premieres counts days from the page’s day; under three left it steps aside and leaves its shows to What’s on', async () => {
    const rows = await getSharedRows(DAY);
    expect(rows.premieres).toEqual([]);
    expect(rows.whatsOn).toMatchObject([{ series: { id: 11 } }]);
    replies['/premieres'] = {
      ...(replies['/premieres'] as object),
      items: [
        premiere(11, '2026-11-13'),
        premiere(12, '2026-11-20'),
        premiere(13, '2026-11-21'),
      ],
    };
    const next = await getSharedRows('2026-11-13');
    expect(
      Array.isArray(next.premieres) &&
        next.premieres.map((item) => [item.series.id, item.daysAway]),
    ).toEqual([
      [11, 0],
      [12, 7],
      [13, 8],
    ]);
    // the only channel's show is drawn above it now: no What's on
    expect(next.whatsOn).toEqual([]);
  });
});

describe('a failed API read', () => {
  it('draws its row’s failed state, kept for the unavailable life, and never throws', async () => {
    replies['/collection/most-popular-this-month'] = new ApiError(503);
    const rows = await getSharedRows('2026-11-13');
    expect(rows.topPicks).toEqual({ unavailable: true });
    expect(cacheLife).toHaveBeenLastCalledWith('unavailable');
  });

  it('claims nothing: the rows below draw as if it were not there', async () => {
    replies['/collection/trending'] = new ApiError(0);
    const rows = await getSharedRows('2026-12-01');
    expect(ids(rows.topPicks)).toEqual([1, 2, 3]);
    expect(cacheLife).toHaveBeenLastCalledWith('unavailable');
  });
});

describe('yesterday’s build standing in for today’s', () => {
  // The API's window is yesterday..tomorrow of the real clock
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(`${DAY}T12:00:00Z`));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('keeps the day’s stills and What’s on for their profile', async () => {
    await getStills(DAY);
    expect(cacheLife).toHaveBeenLastCalledWith('medium');
    await getWhatsOn(DAY);
    expect(cacheLife).toHaveBeenLastCalledWith('medium');
  });

  it('asks for the day builds with their version, so an older CDN copy is never reused', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(`${DAY}T12:00:00Z`));
    await getStills(DAY);
    expect(apiFetch).toHaveBeenLastCalledWith('/home/stills', {
      notFound: 'null',
      query: { date: DAY, v: HOME_BUILDS_VERSION },
    });
    await getWhatsOn(DAY);
    expect(apiFetch).toHaveBeenLastCalledWith('/home/whats-on', {
      notFound: 'null',
      query: { date: DAY, v: HOME_BUILDS_VERSION },
    });
    vi.useRealTimers();
  });

  it('keeps another day’s stills, What’s on or premieres only for the outage life', async () => {
    const yesterday = '2026-11-11';
    replies['/home/stills'] = {
      ...(replies['/home/stills'] as object),
      date: yesterday,
    };
    replies['/home/whats-on'] = {
      ...(replies['/home/whats-on'] as object),
      date: yesterday,
    };

    await getStills(DAY);
    expect(cacheLife).toHaveBeenLastCalledWith('unavailable');
    await getWhatsOn(DAY);
    expect(cacheLife).toHaveBeenLastCalledWith('unavailable');
    // The fixture's premieres were computed the day before DAY: the plan
    // built on them is kept only as long
    replies['/home/stills'] = null;
    replies['/home/whats-on'] = null;
    await getSharedRows(DAY);
    expect(cacheLife).toHaveBeenLastCalledWith('unavailable');
  });
});

describe('What to binge', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(`${DAY}T12:00:00Z`));
    replies['/premieres'] = { ...(replies['/premieres'] as object), date: DAY };
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('is the day’s walls, asked for with the day builds’ version, without what the page draws elsewhere', async () => {
    const { bingeWall } = await getSharedRows(DAY);
    expect(apiFetch).toHaveBeenCalledWith('/home/binge-wall', {
      notFound: 'null',
      query: { date: DAY, v: HOME_BUILDS_VERSION },
    });
    expect(
      Array.isArray(bingeWall) &&
        bingeWall.map(({ key, picks }) => [
          key,
          ...picks.map(({ series }: { series: { id: number } }) => series.id),
        ]),
    ).toEqual([
      ['tonight', 201, 202, 203],
      ['weekend', 211, 212, 213],
    ]);
    expect(cacheLife).toHaveBeenLastCalledWith('short');
  });

  it('draws nothing on a day nothing fits (the API’s 404)', async () => {
    replies['/home/binge-wall'] = null;
    expect((await getSharedRows(DAY)).bingeWall).toEqual([]);
  });

  it('keeps another day’s walls, or a failed read, only for the outage life', async () => {
    replies['/home/binge-wall'] = {
      ...(replies['/home/binge-wall'] as object),
      date: '2026-11-11',
    };
    await getSharedRows(DAY);
    expect(cacheLife).toHaveBeenLastCalledWith('unavailable');
    replies['/home/binge-wall'] = new ApiError(503);
    expect((await getSharedRows(DAY)).bingeWall).toEqual({ unavailable: true });
    expect(cacheLife).toHaveBeenLastCalledWith('unavailable');
  });
});

describe('New this week', () => {
  const release = (id: number, rank: number, backdrop = true): NewRelease => ({
    date: '2026-11-10',
    kind: 'new-series',
    rank,
    seasonNumber: 1,
    series: { ...show(id), backdropImage: backdrop ? 'b' : '' },
  });

  // The API's window is yesterday..tomorrow of the real clock
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(`${DAY}T12:00:00Z`));
    replies['/home/new-this-week'] = {
      date: DAY,
      items: [
        release(1, 1),
        release(13, 2, false),
        release(9, 3),
        release(14, 4),
        release(11, 5),
        release(15, 6),
      ],
    };
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('asks the API for the page’s day', async () => {
    await getSharedRows(DAY);
    expect(apiFetch).toHaveBeenCalledWith('/home/new-this-week', {
      query: { date: DAY },
    });
  });

  it('gives way to the rows above it, and leads with the first left that has a backdrop', async () => {
    replies['/premieres'] = { ...(replies['/premieres'] as object), date: DAY };
    const { newThisWeek } = await getSharedRows(DAY);
    expect(
      Array.isArray(newThisWeek) &&
        newThisWeek.map((item) => [item.series.id, item.rank]),
    ).toEqual([
      [14, 4],
      [13, 2],
      [11, 5],
      [15, 6],
    ]);
    expect(cacheLife).toHaveBeenLastCalledWith('short');
  });

  it('keeps another day’s list only for the outage life', async () => {
    replies['/home/new-this-week'] = {
      ...(replies['/home/new-this-week'] as object),
      date: '2026-11-11',
    };
    await getSharedRows(DAY);
    expect(cacheLife).toHaveBeenLastCalledWith('unavailable');
  });

  it('Premieres asks with the page’s day and the day builds’ version, so each has its own CDN copy', async () => {
    await getSharedRows(DAY);
    expect(apiFetch).toHaveBeenCalledWith('/premieres', {
      query: { date: DAY, v: HOME_BUILDS_VERSION },
    });
  });

  it('is Unavailable when the API fails', async () => {
    replies['/home/new-this-week'] = new ApiError(503);
    const { newThisWeek } = await getSharedRows(DAY);
    expect(newThisWeek).toEqual({ unavailable: true });
  });

  it('is the row Premieres gives way to', async () => {
    replies['/home/new-this-week'] = {
      date: DAY,
      items: [release(11, 1), release(12, 2), release(14, 3)],
    };
    replies['/premieres'] = {
      ...(replies['/premieres'] as object),
      items: [
        premiere(12, '2026-11-13'),
        premiere(16, '2026-11-20'),
        premiere(17, '2026-11-20'),
        premiere(18, '2026-11-21'),
      ],
    };
    const { premieres } = await getSharedRows(DAY);
    expect(
      Array.isArray(premieres) && premieres.map((item) => item.series.id),
    ).toEqual([16, 17, 18]);
  });
});

describe('the Countdown', () => {
  const due = (...premieres: ReadonlyArray<Premiere>) => {
    replies['/premieres'] = {
      countdown: { isDue: true, items: premieres },
      date: DAY,
      items: [],
    };
  };

  it('takes the stills’ slot when a big premiere is due', async () => {
    due(premiere(30, '2026-11-14'));
    expect((await getSharedRows(DAY)).stills).toMatchObject({
      kind: 'countdown',
      premieres: [{ daysAway: 2, series: { id: 30 } }],
    });
    await expect(getStillsSlot(DAY)).resolves.toEqual({
      count: 1,
      kind: 'countdown',
    });
  });

  it('leaves the slot to the stills when a row above draws its premieres', async () => {
    due(premiere(2, '2026-11-14'));
    expect((await getSharedRows(DAY)).stills).toMatchObject({ kind: 'stills' });
  });
});

describe('the stills’ placeholder', () => {
  it('takes the count of the season drawn', async () => {
    replies['/home/stills'] = { date: DAY, picks: [season(20, 3)] };
    await expect(getStillsSlot(DAY)).resolves.toEqual({
      count: 3,
      kind: 'stills',
    });
  });

  it('draws nothing when the slot draws nothing (the API’s 404)', async () => {
    replies['/home/stills'] = null;
    await expect(getStillsSlot(DAY)).resolves.toEqual({
      count: null,
      kind: null,
    });
  });

  it('is the stills’ when the API is unavailable', async () => {
    replies['/home/stills'] = new ApiError(503);
    await expect(getStillsSlot(DAY)).resolves.toEqual({
      count: null,
      kind: 'stills',
    });
  });
});
