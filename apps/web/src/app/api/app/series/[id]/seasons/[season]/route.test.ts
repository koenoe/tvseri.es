import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  appRequest,
  failApiReads,
  paramsOf,
  useStubApi,
  verifyStubToken,
} from '../../../../_lib/testing/appCall';
import { expectContract } from '../../../../_lib/testing/contract';

const authClient = vi.hoisted(() => ({ verify: vi.fn() }));
vi.mock('@/auth/client', () => ({ getAuthClient: () => authClient }));
// The cached reads (`'use cache'`) run uncached here, against the stub API
vi.mock('next/cache', () => ({
  cacheLife: () => undefined,
  cacheTag: () => undefined,
}));

const { GET } = await import('./route');

const get = (id: string, season: string, viewer?: string | null) =>
  GET(
    appRequest(`/series/${id}/seasons/${season}`, { viewer }),
    paramsOf({ id, season }),
  );

const apiPaths = () =>
  vi.mocked(fetch).mock.calls.map(([url]) => new URL(String(url)).pathname);

beforeEach(async () => {
  await useStubApi();
  authClient.verify.mockImplementation(verifyStubToken);
});

type Tile = Readonly<{
  description: string;
  mark: string;
  record: unknown;
  runtime: string;
  runtimeMinutes: number;
}>;

describe('GET /api/app/series/:id/seasons/:season', () => {
  it('keeps the answer only briefly while the binge day can’t be read', async () => {
    failApiReads(/\/binge$/);
    const res = await get('136315', '2', null);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe(
      'public, s-maxage=30, stale-while-revalidate=86400',
    );
  });

  it('answers for everyone as the page’s shell does: no marks, no records, the season’s own facts', async () => {
    const res = await get('136315', '2', null);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe(
      'public, s-maxage=86400, stale-while-revalidate=21600',
    );
    expect(res.headers.get('vary')).toBe('x-client-platform, x-client-version');
    const body = await res.json();
    expect(body.facts.count).toBe('10 episodes');
    expect(body.watched).toBeNull();
    const tiles: ReadonlyArray<Tile> = [
      body.focus?.episode,
      ...body.open,
    ].filter(Boolean);
    expect(tiles.every((tile) => tile.record === null)).toBe(true);
    // the wall's two-line overview on every tile
    expect(tiles.every((tile) => typeof tile.description === 'string')).toBe(
      true,
    );
    expect(tiles.some((tile) => tile.description !== '')).toBe(true);
    // the minutes beside the words, for a total the app adds up
    expect(
      body.open
        .slice(0, 3)
        .map(({ runtime, runtimeMinutes }: Tile) => [runtime, runtimeMinutes]),
    ).toEqual([
      ['30m', 30],
      ['31m', 31],
      ['27m', 27],
    ]);
    expect(
      body.line.every(({ mark }: Tile) => mark === 'open' || mark === 'next'),
    ).toBe(true);
    expect(apiPaths().filter((path) => /^\/(me|user)\//.test(path))).toEqual(
      [],
    );
    await expectContract('season', 'signed-out', body);
  });

  it('answers a signed-in request the same, never the viewer’s marks (those are /me)', async () => {
    const anonymous = await (await get('136315', '3', null)).json();
    const res = await get('136315', '3');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(anonymous);
    expect(apiPaths().filter((path) => /^\/(me|user)\//.test(path))).toEqual(
      [],
    );
  });

  it('is 401 for a token it can’t accept, so the app refreshes it', async () => {
    authClient.verify.mockResolvedValue({ aud: 'website', subject: {} });
    expect((await get('136315', '3')).status).toBe(401);
  });

  it('keeps a 200-episode season small: every tile, folded after 6 wide and 1 narrow', async () => {
    const res = await get('900002', '7', null);
    const text = await res.text();
    const body = JSON.parse(text);
    expect(body.open.length + (body.focus ? 1 : 0)).toBe(200);
    expect(body.fold).toMatchObject({ narrow: 1, wide: 6 });
    // a tile is its words, its two-line overview and two URLs: no layout hints
    expect(text.length).toBeLessThan(200 * 600);
  });

  it.each([
    ['a season the series doesn’t have', '136315', '9'],
    ['a series that isn’t there', 'abc', '1'],
  ])('is 404 for %s', async (_, id, season) => {
    expect((await get(id, season, null)).status).toBe(404);
  });
});
