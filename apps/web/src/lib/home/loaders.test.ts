import { HOME_MOMENTS_VERSION } from '@tvseri.es/constants';
import type { NewRelease, Premiere, TvSeries } from '@tvseri.es/schemas';
import { featureKindOfDay, toyKindOfDay } from '@tvseri.es/utils';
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

const { getFeature, getFeatureSlot, getSharedRows, getToy, getToySlot } =
  await import('./loaders');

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
    '/home/feature': {
      date: DAY,
      feature: {
        allTime: null,
        alternates: [{ allTime: null, rank: 2, series: show(9), yearsOld: 30 }],
        kind: 'archive',
        rank: 1,
        series: show(7),
        yearsOld: 24,
      },
    },
    '/home/hidden-gems': [show(4), show(6), show(7), show(8)],
    '/home/new-this-week': { date: DAY, items: [] },
    '/home/toy': {
      date: DAY,
      toy: {
        channels: [
          {
            network: { id: 1, logo: '', logoKind: 'icon', name: 'N' },
            series: show(11),
          },
        ],
        kind: 'whats-on',
      },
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

describe('Hidden gems', () => {
  it('asks the API for the ISO week of the page’s day (one key a week)', async () => {
    await getSharedRows('2026-11-15');
    expect(apiFetch).toHaveBeenCalledWith('/home/hidden-gems', {
      query: { week: '2026-W46' },
    });
    await getSharedRows('2026-11-16');
    expect(apiFetch).toHaveBeenCalledWith('/home/hidden-gems', {
      query: { week: '2026-W47' },
    });
  });
});

describe('the signed-out page: no show twice', () => {
  it('each row skips the shows of the rows above it, in page order', async () => {
    const rows = await getSharedRows(DAY);
    expect(ids(rows.spotlight)).toEqual([1]);
    // Top Picks gives way to the spotlight
    expect(ids(rows.topPicks)).toEqual([2, 3]);
    expect(ids(rows.pick)).toEqual(expect.arrayContaining([4, 5]));
    // Hidden gems gives way to the deck above it
    expect(ids(rows.hiddenGems)).toEqual([6, 7, 8]);
    // the archive's show is in Hidden gems: its next pick takes the slot
    expect(rows.feature).toMatchObject({ kind: 'archive', series: { id: 9 } });
  });

  it('Premieres counts days from the page’s day; under three left it steps aside and leaves its shows to the toy', async () => {
    const rows = await getSharedRows(DAY);
    expect(rows.premieres).toEqual([]);
    expect(rows.toy).toMatchObject({
      kind: 'toy',
      toy: { channels: [{ series: { id: 11 } }] },
    });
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
    // the toy's only channel is drawn above it now: no toy
    expect(next.toy).toBeNull();
  });
});

describe('a failed API read', () => {
  it('draws its row’s failed state, kept for the unavailable life, and never throws', async () => {
    replies['/home/hidden-gems'] = new ApiError(503);
    const rows = await getSharedRows('2026-11-13');
    expect(rows.hiddenGems).toEqual({ unavailable: true });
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

  it('keeps the day’s feature and toy for their profile', async () => {
    await getFeature(DAY);
    expect(cacheLife).toHaveBeenLastCalledWith('medium');
    await getToy(DAY);
    expect(cacheLife).toHaveBeenLastCalledWith('medium');
  });

  it('asks for the day’s moments with their version, so an older CDN copy is never reused', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(`${DAY}T12:00:00Z`));
    await getFeature(DAY);
    expect(apiFetch).toHaveBeenLastCalledWith('/home/feature', {
      notFound: 'null',
      query: { date: DAY, v: HOME_MOMENTS_VERSION },
    });
    await getToy(DAY);
    expect(apiFetch).toHaveBeenLastCalledWith('/home/toy', {
      notFound: 'null',
      query: { date: DAY, v: HOME_MOMENTS_VERSION },
    });
    vi.useRealTimers();
  });

  it('keeps another day’s feature, toy or premieres only for the outage life', async () => {
    const yesterday = '2026-11-11';
    replies['/home/feature'] = {
      ...(replies['/home/feature'] as object),
      date: yesterday,
    };
    replies['/home/toy'] = {
      ...(replies['/home/toy'] as object),
      date: yesterday,
    };

    await getFeature(DAY);
    expect(cacheLife).toHaveBeenLastCalledWith('unavailable');
    await getToy(DAY);
    expect(cacheLife).toHaveBeenLastCalledWith('unavailable');
    // The fixture's premieres were computed the day before DAY: the plan
    // built on them is kept only as long
    replies['/home/feature'] = null;
    replies['/home/toy'] = null;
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

  it('is the day’s walls, asked for with the moments’ version, without what the page draws elsewhere', async () => {
    const { bingeWall } = await getSharedRows(DAY);
    expect(apiFetch).toHaveBeenCalledWith('/home/binge-wall', {
      notFound: 'null',
      query: { date: DAY, v: HOME_MOMENTS_VERSION },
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
        release(7, 3),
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

  it('Premieres asks with the page’s day, so each day has its own CDN copy', async () => {
    await getSharedRows(DAY);
    expect(apiFetch).toHaveBeenCalledWith('/premieres', {
      query: { date: DAY },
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

describe('the rotating slots’ placeholders', () => {
  it('take the kind the API drew, and the stills’ count', async () => {
    replies['/home/feature'] = {
      date: DAY,
      feature: {
        kind: 'stills',
        series: show(20),
        stills: [{}, {}, {}],
      },
    };
    await expect(getFeatureSlot(DAY)).resolves.toEqual({
      count: 3,
      kind: 'stills',
    });
    await expect(getToySlot(DAY)).resolves.toBe('whats-on');
  });

  it('draw nothing when the slot draws nothing (the API’s 404)', async () => {
    replies['/home/feature'] = null;
    replies['/home/toy'] = null;
    await expect(getFeatureSlot(DAY)).resolves.toEqual({
      count: null,
      kind: null,
    });
    await expect(getToySlot(DAY)).resolves.toBeNull();
  });

  it('take the day’s plan when the API is unavailable', async () => {
    replies['/home/feature'] = new ApiError(503);
    replies['/home/toy'] = new ApiError(503);
    await expect(getFeatureSlot(DAY)).resolves.toEqual({
      count: null,
      kind: featureKindOfDay(DAY),
    });
    await expect(getToySlot(DAY)).resolves.toBe(toyKindOfDay(DAY));
  });
});
