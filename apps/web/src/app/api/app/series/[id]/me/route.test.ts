import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  seriesPrefs,
  setSeriesPrefs,
  userState,
  VIEWERS,
} from '../../../../../../../e2e/stub-api/fixtures/show/store.ts';
import {
  appRequest,
  paramsOf,
  useStubApi,
  verifyStubToken,
} from '../../../_lib/testing/appCall';
import { expectContract } from '../../../_lib/testing/contract';

const authClient = vi.hoisted(() => ({ verify: vi.fn() }));
vi.mock('@/auth/client', () => ({ getAuthClient: () => authClient }));
// The cached reads (`'use cache'`) run uncached here, against the stub API
vi.mock('next/cache', () => ({
  cacheLife: () => undefined,
  cacheTag: () => undefined,
}));

const { GET } = await import('./route');

const get = (id: string, viewer?: string | null) =>
  GET(appRequest(`/series/${id}/me`, { viewer }), paramsOf({ id }));

beforeEach(async () => {
  await useStubApi();
  authClient.verify.mockImplementation(verifyStubToken);
});

describe('GET /api/app/series/:id/me', () => {
  it('answers the viewer’s line, lists, Next up and season in the page’s words', async () => {
    // alex: S1 and S2 watched but S2E5 skipped, S3E1 to E4 watched, favourited
    const res = await get('136315');
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('private, no-cache');
    const body = await res.json();
    expect(body.lists).toEqual({ favourite: true, watchlist: false });
    // tracked (and answered): "Seen The Bear before?" never asks
    expect(body.askFirstTracking).toBe(false);
    expect(body.nextUp).toEqual({ episodeNumber: 5, seasonNumber: 3 });
    expect(body.season).toBe(3);
    expect(body.watchedCount).toBe(21);
    expect(body.airedCount).toBe(47);
    expect(body.started).toBe(true);
    expect(body.allWatched).toBe(false);
    expect(
      body.circle.map((person: { username: string }) => person.username),
    ).toEqual(['juno', 'tamsin', 'oskar', 'bea']);
    // the count beside the level, worded as the web's circle sheet does
    expect(body.circle[0].sharedLine).toBe('34 shared series');
    expect(body.remote.next).toMatchObject({
      disabled: false,
      episode: { episodeNumber: 5, seasonNumber: 3 },
      label: 'Watched next episode',
    });
    expect(body.remote.stop).toMatchObject({
      disabled: false,
      label: 'Stopped watching',
      latched: false,
    });
    expect(body.remote.snooze).toMatchObject({
      disabled: false,
      label: 'Snooze',
      latched: false,
      snoozedUntil: null,
    });
    expect(body.progress.percent).toBe('46%');
    expect(
      body.progress.facts.map((fact: { text: string }) => fact.text),
    ).toEqual(['21 watched', '1 skipped', expect.stringMatching(/h .*left$/)]);
    expect(body.seasons.map(({ state }: { state: string }) => state)).toEqual([
      'Watched',
      'Watched',
      '4 of 10',
      'Not started',
      'Not started',
    ]);
    await expectContract('series-me', 'partway', body);
  });

  it('starts a viewer with nothing tracked at the first season, nothing watched', async () => {
    const body = await (await get('136315', VIEWERS.nina.id)).json();
    expect(body.nextUp).toEqual({ episodeNumber: 1, seasonNumber: 1 });
    expect(body.season).toBe(1);
    expect(body.progress.percent).toBe('0%');
    expect(body.progress.facts[0].text).toBe('0 of 47 watched');
    // nothing tracked, never answered: the page asks "Seen The Bear before?"
    expect(body.askFirstTracking).toBe(true);
    await expectContract('series-me', 'new', body);
  });

  it('says when the airing season’s next episode is', async () => {
    const body = await (await get('900001')).json();
    expect(body.progress.airing).toBe(true);
    expect(
      body.progress.facts.find(
        (fact: { kind: string }) => fact.kind === 'next',
      ),
    ).toMatchObject({ text: 'next Fri Nov 13' });
    await expectContract('series-me', 'airing', body);
  });

  it('says where a stopped series stopped, in the tail’s place', async () => {
    const state = userState(VIEWERS.alex.id);
    if (!state) {
      throw new Error('alex has no state');
    }
    const prefs = seriesPrefs(state, 136315);
    setSeriesPrefs(state, 136315, { ...prefs, paused: 'stop' });
    try {
      const body = await (await get('136315')).json();
      const tail = body.progress.facts.at(-1);
      expect(tail).toMatchObject({
        icon: true,
        kind: 'stopped',
        short: 'Stopped at S03E04',
      });
      expect(tail.text).toMatch(/^Stopped at S03E04 · [A-Z][a-z]{2} \d{4}$/);
      await expectContract('series-me', 'stopped', body);
    } finally {
      setSeriesPrefs(state, 136315, prefs);
    }
  });

  it('is a failed read, never a zero, when the viewer’s marks can’t be read', async () => {
    const real = vi.mocked(fetch).getMockImplementation();
    vi.mocked(fetch).mockImplementation((input, init) =>
      String(input).includes('/watched/')
        ? Promise.resolve(Response.json({}, { status: 500 }))
        : (real?.(input, init) ?? Promise.reject(new Error('no stub'))),
    );
    const res = await get('136315');
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: 'Failed' });
  });

  it('is 401 signed out: these parts are a viewer’s', async () => {
    const res = await get('136315', null);
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'Unauthorized' });
  });

  it('is 404 for an id that can’t be a series', async () => {
    expect((await get('abc')).status).toBe(404);
  });
});
