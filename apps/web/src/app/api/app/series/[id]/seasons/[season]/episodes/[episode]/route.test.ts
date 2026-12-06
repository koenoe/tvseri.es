import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  appRequest,
  paramsOf,
  useStubApi,
  verifyStubToken,
} from '../../../../../../_lib/testing/appCall';
import { expectContract } from '../../../../../../_lib/testing/contract';

const authClient = vi.hoisted(() => ({ verify: vi.fn() }));
vi.mock('@/auth/client', () => ({ getAuthClient: () => authClient }));
// The cached reads (`'use cache'`) run uncached here, against the stub API
vi.mock('next/cache', () => ({
  cacheLife: () => undefined,
  cacheTag: () => undefined,
}));

const { GET } = await import('./route');

const get = (
  id: string,
  season: string,
  episode: string,
  viewer?: string | null,
) =>
  GET(
    appRequest(`/series/${id}/seasons/${season}/episodes/${episode}`, {
      viewer,
    }),
    paramsOf({ episode, id, season }),
  );

beforeEach(async () => {
  await useStubApi();
  authClient.verify.mockImplementation(verifyStubToken);
});

type Block = Readonly<{ role: string }>;

describe('GET /api/app/series/:id/seasons/:season/episodes/:episode', () => {
  it('answers Next up’s sheet: its facts, the record, the steps and the roll', async () => {
    const res = await get('136315', '3', '5');
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('private, no-cache');
    const body = await res.json();
    expect(body).toMatchObject({
      code: 'S03E05',
      mark: 'next',
      next: { episodeNumber: 6, seasonNumber: 3 },
      position: 'Episode 5 of 10',
      previous: { episodeNumber: 4, seasonNumber: 3 },
      record: { at: null, text: 'Not watched yet' },
      season: 'Season 3',
      sub: 'Next up',
      title: 'Children',
    });
    expect(body.credits.map((block: Block) => block.role)).toContain(
      'Starring',
    );
    await expectContract('episode', 'next-up', body);
  });

  it('steps from a season’s last episode into the next season', async () => {
    const body = await (await get('136315', '1', '8')).json();
    expect(body.next).toEqual({ episodeNumber: 1, seasonNumber: 2 });
    expect(body.record).toEqual({
      at: expect.any(Number),
      text: 'Watched {when}',
    });
    await expectContract('episode', 'watched', body);
  });

  it('answers signed out with no record and no Next up, for the CDN to keep', async () => {
    const res = await get('136315', '2', '5', null);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toContain('public');
    const body = await res.json();
    expect(body.record).toBeNull();
    expect(body.sub).toBeNull();
    expect(body.title).toBeTruthy();
    await expectContract('episode', 'signed-out', body);
  });

  it('says a skipped episode is skipped', async () => {
    const body = await (await get('136315', '2', '5')).json();
    expect(body.mark).toBe('skipped');
    expect(body.record).toEqual({ at: null, text: 'Skipped' });
  });

  it.each([
    ['an episode past the season’s end', '136315', '1', '9'],
    ['a season the series doesn’t have', '136315', '9', '1'],
    ['an episode that can’t be a number', '136315', '1', 'x'],
  ])('is 404 for %s', async (_, id, season, episode) => {
    const res = await get(id, season, episode);
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'NotFound' });
  });
});
