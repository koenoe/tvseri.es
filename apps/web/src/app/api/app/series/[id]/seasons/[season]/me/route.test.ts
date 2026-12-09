import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  appRequest,
  paramsOf,
  useStubApi,
  verifyStubToken,
} from '../../../../../_lib/testing/appCall';
import { expectContract } from '../../../../../_lib/testing/contract';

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
    appRequest(`/series/${id}/seasons/${season}/me`, { viewer }),
    paramsOf({ id, season }),
  );

beforeEach(async () => {
  await useStubApi();
  authClient.verify.mockImplementation(verifyStubToken);
});

type Tile = Readonly<{ code: string; mark: string }>;

describe('GET /api/app/series/:id/seasons/:season/me', () => {
  it('answers Next up first, the rest folded on a narrow screen, then the watched stack', async () => {
    // alex: S3E1 to E4 watched (E3 without a date), E5 is Next up
    const res = await get('136315', '3');
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('private, no-cache');
    const body = await res.json();
    expect(body.name).toBe('Season 3');
    expect(body.facts.count).toBe('4 of 10 watched');
    expect(body.focus.episode).toMatchObject({ code: 'S03E05', mark: 'next' });
    expect(body.focus.left).toMatch(/^6 left in Season 3 · \dh \d\dm$/);
    expect(body.open.map((tile: Tile) => tile.code)).toEqual([
      'S03E06',
      'S03E07',
      'S03E08',
      'S03E09',
      'S03E10',
    ]);
    expect(body.fold).toEqual({
      label: 'Show all 10 episodes',
      narrow: 1,
      wide: null,
    });
    expect(body.line.map((segment: Tile) => segment.mark)).toEqual([
      'watched',
      'watched',
      'unknown',
      'watched',
      'next',
      'open',
      'open',
      'open',
      'open',
      'open',
    ]);
    expect(body.line[4]).toEqual({
      episodeNumber: 5,
      mark: 'next',
      weight: 35,
    });
    expect(body.watched.heading).toBe('4 watched');
    expect(body.watched.items).toHaveLength(1);
    expect(body.watched.items[0].stack.title).toBe('E01–E04 · watched');
    expect(
      body.watched.items[0].stack.episodes.map((tile: Tile) => tile.mark),
    ).toEqual(['watched', 'watched', 'unknown', 'watched']);
    await expectContract('season', 'next-up', body);
  });

  it('words the records: a skip, a watch without a date, a dated watch the app words', async () => {
    const body = await (await get('136315', '2')).json();
    expect(body.facts.skipped).toBe('1 skipped');
    expect(body.watched.heading).toBe('9 watched · 1 skipped');
    const [first, skipped, last] = body.watched.items;
    expect(first.stack.title).toBe('E01–E04 · watched');
    expect(skipped.episode.record).toEqual({
      at: null,
      restore: null,
      source: null,
      text: 'Skipped',
    });
    expect(last.stack.title).toBe('E06–E10 · watched');
    // Each watch carries the whole record to post back: undated stays undated
    expect(first.stack.episodes[2].record).toEqual({
      at: null,
      restore: {
        dateUnknown: true,
        kind: 'restore',
        provider: 'Disney+',
        runtime: 27,
        source: 'here',
        watchedAt: Date.parse('2026-11-10T19:00:00.000Z'),
      },
      source: null,
      text: 'Watched · don’t remember when',
    });
    expect(first.stack.episodes[0].record).toEqual({
      at: Date.parse('2023-07-19T21:12:00.000Z'),
      restore: {
        kind: 'restore',
        provider: 'Disney+',
        runtime: 30,
        source: 'here',
        watchedAt: Date.parse('2023-07-19T21:12:00.000Z'),
      },
      source: null,
      text: 'Watched {when}',
    });
    // A sync's tag rides along, so a restored mark rejoins its sync
    expect(last.stack.episodes[0].record.restore).toMatchObject({
      importId: 'netflix-sync:5d0c1a2b-3c4d-4e5f-8a9b-0c1d2e3f4a5b',
      source: 'netflix-sync',
    });
    expect(body.focus).toBeNull();
    expect(body.open).toEqual([]);
    expect(body.facts.last).toEqual({ kind: 'eye', text: 'Watched' });
    await expectContract('season', 'watched', body);
  });

  it('is 401 signed out: the marks are a viewer’s', async () => {
    const res = await get('136315', '3', null);
    expect(res.status).toBe(401);
  });

  it('lists the airing season’s episodes still to come, with their air dates', async () => {
    const body = await (await get('900001', '5')).json();
    const upcoming = body.open.filter((tile: Tile) => tile.mark === 'unaired');
    expect(upcoming.length).toBeGreaterThan(0);
    expect(upcoming[0]).toMatchObject({
      airDate: '2026-11-13',
      code: 'S05E04',
    });
    expect(body.facts.last).toEqual({ kind: 'pink', text: 'Next E04 Fri' });
    await expectContract('season', 'airing', body);
  });

  it('names the specials and words their facts', async () => {
    const body = await (await get('900006', '0')).json();
    expect(body.name).toBe('Specials');
    expect(body.number).toBe(0);
    expect(body.line.length).toBeGreaterThan(0);
    await expectContract('season', 'specials', body);
  });

  it('keeps a 200-episode season small: every tile, folded after 6 wide and 1 narrow', async () => {
    const res = await get('900002', '7');
    const text = await res.text();
    const body = JSON.parse(text);
    expect(body.open).toHaveLength(200);
    expect(body.fold).toMatchObject({ narrow: 1, wide: 6 });
    // a tile is its words, its two-line overview and two URLs: no layout hints
    expect(text.length).toBeLessThan(200 * 600);
  });

  it.each([
    ['a season the series doesn’t have', '136315', '9'],
    ['a season that can’t be a number', '136315', 'one'],
    ['a series that isn’t there', 'abc', '1'],
  ])('is 404 for %s', async (_, id, season) => {
    const res = await get(id, season);
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'NotFound' });
  });
});
