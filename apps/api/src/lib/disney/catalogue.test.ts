import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { db } from '../../../test/db';
import {
  type FakeDisney,
  type FakeTile,
  fakeDisney,
  pidOf,
} from '../../../test/fakeDisney';
import { prepareDisneyCatalogue } from './catalogue';
import type { DisneySession } from './client';

vi.mock('@tvseri.es/utils', async (original) => ({
  ...(await original<typeof import('@tvseri.es/utils')>()),
  sleep: async () => {},
}));

const NOW = Date.parse('2026-11-30T12:00:00Z');
const noPause = async () => {};

let disney: FakeDisney;
let session: DisneySession;

const film = (id: string, title: string): FakeTile => ({
  id,
  kind: 'film',
  pid: pidOf(id),
  runtime: 5400,
  title,
});

const episode = (
  seriesId: string,
  season: number,
  number: number,
): FakeTile => {
  const id = `${seriesId}-s${season}e${number}`;
  return {
    episode: number,
    id,
    kind: 'episode',
    pid: pidOf(id),
    runtime: 1500,
    season,
    seriesId,
    title: `Episode ${number}`,
  };
};

const seed = () => {
  disney.state.nav.push(
    { id: 'page-home-0000000000000000000000000000000000', name: 'Home' },
    { id: 'page-series-00000000000000000000000000000000', name: 'Series' },
  );
  disney.state.pages.set('page-home-0000000000000000000000000000000000', {
    links: [
      { pageId: 'entity-hub-one', style: 'brand' },
      // A title's own page is opened per series, never followed from a shelf
      { pageId: 'entity-some-title', style: 'details_standard' },
    ],
    // An episode on Home: its series isn't on the tile
    tiles: [film('film-up', 'A Film Up'), episode('series-b', 1, 2)],
  });
  disney.state.pages.set('entity-hub-one', {
    links: [{ pageId: 'entity-hub-two', style: 'collection' }],
    tiles: [film('film-hub', 'A Hub Film')],
  });
  disney.state.pages.set('entity-hub-two', {
    links: [{ pageId: 'entity-hub-three', style: 'collection' }],
    tiles: [film('film-deep', 'A Deep Film')],
  });
  // Three links from the navigation: too far to follow
  disney.state.pages.set('entity-hub-three', {
    links: [],
    tiles: [film('film-too-deep', 'Too Deep')],
  });
  disney.state.series.set('series-a', {
    id: 'series-a',
    name: 'Series A',
    pid: pidOf('series-a'),
    seasons: [
      {
        episodes: [episode('series-a', 1, 1), episode('series-a', 1, 2)],
        id: 'season-a1',
      },
      { episodes: [episode('series-a', 2, 1)], id: 'season-a2' },
    ],
  });
  disney.state.series.set('series-b', {
    id: 'series-b',
    name: 'Series B',
    pid: pidOf('series-b'),
    seasons: [
      {
        episodes: [episode('series-b', 1, 1), episode('series-b', 1, 2)],
        id: 'season-b1',
      },
    ],
  });
};

/** Steps until the list is ready, each allowed `budget` requests */
const prepareFully = async (budget = Number.POSITIVE_INFINITY) => {
  for (let step = 0; step < 200; step++) {
    let left = budget;
    const result = await prepareDisneyCatalogue({
      builder: 'profile-koen',
      hasTime: () => left-- > 0,
      now: NOW,
      pace: noPause,
      session,
    });
    if (!result.ok || 'titles' in result) {
      return result;
    }
  }
  throw new Error('never ready');
};

beforeEach(async () => {
  disney = fakeDisney();
  disney.state.sessions.set('access', 'profile-koen');
  session = { accessToken: 'access', kids: false, market: 'GB' };
  vi.stubGlobal('fetch', disney.fetch);
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  seed();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const titlesOf = (result: Awaited<ReturnType<typeof prepareFully>>) =>
  new Map(
    result.ok && 'titles' in result
      ? [...result.titles].map(([pid, { entry }]) => [pid, entry])
      : [],
  );

describe('prepareDisneyCatalogue', () => {
  it('lists the navigation’s pages, the collections two links on, and every series’ episodes', async () => {
    const titles = titlesOf(await prepareFully());
    const keys = [...titles.values()].map(({ key }) => key).sort();
    expect(keys).toEqual(
      [
        'film-up',
        'film-hub',
        'film-deep',
        'series-a-s1e1',
        'series-a-s1e2',
        'series-a-s2e1',
        'series-b-s1e1',
        'series-b-s1e2',
      ].sort(),
    );
    expect(disney.callsTo('entity-hub-three')).toHaveLength(0);
    expect(disney.callsTo('entity-some-title')).toHaveLength(0);
    // Only the season the series page left empty is asked for
    expect(disney.callsTo('/season/').map(({ url }) => url.pathname)).toEqual([
      '/explore/v1.21/season/season-a2',
    ]);
  });

  it('names an episode’s series, season, number and runtime', async () => {
    const titles = titlesOf(await prepareFully());
    expect(titles.get(pidOf('series-a-s2e1'))).toEqual({
      episode: 1,
      key: 'series-a-s2e1',
      pid: pidOf('series-a-s2e1'),
      runtime: 1500,
      season: 2,
      series: 'Series A',
      seriesId: 'series-a',
      title: 'Episode 1',
    });
    expect(titles.get(pidOf('film-up'))).toEqual({
      key: 'film-up',
      pid: pidOf('film-up'),
      runtime: 5400,
      title: 'A Film Up',
    });
  });

  // Home's tile came first; the series page's record is the one that names it
  it('keeps the record that names the series when a title is on both', async () => {
    const titles = titlesOf(await prepareFully());
    expect(titles.get(pidOf('series-b-s1e2'))).toMatchObject({
      series: 'Series B',
      seriesId: 'series-b',
    });
  });

  it('lists across steps at one request a step, each page once', async () => {
    const titles = titlesOf(await prepareFully(1));
    expect(titles.size).toBe(8);
    const asked = disney.state.calls.map(({ url }) => url.pathname);
    expect(new Set(asked).size).toBe(asked.length);
  });

  it('keeps the stored list for the next step and member', async () => {
    await prepareFully();
    const before = disney.state.calls.length;
    const again = await prepareDisneyCatalogue({
      builder: 'profile-beth',
      hasTime: () => true,
      now: NOW + 86_400_000,
      pace: noPause,
      session,
    });
    expect(again.ok && 'titles' in again && again.titles.size).toBe(8);
    expect(disney.state.calls).toHaveLength(before);
  });

  // Found by its display text: without it no series would be opened, and
  // every episode would read as never played
  it('reads a navigation without a Series page as changed', async () => {
    disney.state.nav.splice(1, 1);
    expect(await prepareFully()).toEqual({ ok: false, reason: 'changed' });
  });

  it('skips a series page that has gone', async () => {
    disney.state.failNext.push({
      match: (url) => url.pathname.endsWith('/page/entity-series-a'),
      status: 404,
      text: '{}',
    });
    const titles = titlesOf(await prepareFully());
    expect(titles.has(pidOf('series-a-s1e1'))).toBe(false);
    expect(titles.has(pidOf('series-b-s1e1'))).toBe(true);
  });

  // One odd page would otherwise hold the market's listing up for every member
  it('skips a series page in another shape and lists the rest', async () => {
    for (const status of [200, 403]) {
      disney.state.failNext.push({
        match: (url) => url.pathname.endsWith('/page/entity-series-a'),
        status,
        text: '{"data":{}}',
      });
      const titles = titlesOf(await prepareFully());
      expect(titles.has(pidOf('series-a-s1e1'))).toBe(false);
      expect(titles.has(pidOf('series-b-s1e1'))).toBe(true);
      db.reset();
    }
  });

  it('reads odd page after odd page as changed', async () => {
    for (const id of ['series-c', 'series-d']) {
      disney.state.series.set(id, {
        id,
        name: id,
        pid: pidOf(id),
        seasons: [{ episodes: [episode(id, 1, 1)], id: `${id}-1` }],
      });
    }
    disney.state.failNext.push(
      ...['series-a', 'series-b', 'series-c'].map((id) => ({
        match: (url: URL) => url.pathname.endsWith(`/page/entity-${id}`),
        status: 200,
        text: '{"data":{}}',
      })),
    );
    expect(await prepareFully()).toEqual({ ok: false, reason: 'changed' });
  });

  // The access token was minted this step: the next open's refresh says
  // whether the session is gone
  it('stops as unavailable on a 401 and goes on from there in a later step', async () => {
    disney.state.failNext.push({
      match: (url) => url.pathname.endsWith('/page/entity-series-b'),
      status: 401,
      text: '{"errors":[{"code":"access-token.invalid"}]}',
    });
    expect(await prepareFully()).toEqual({ ok: false, reason: 'unavailable' });
    expect(titlesOf(await prepareFully()).size).toBe(8);
  });

  it('keeps markets apart', async () => {
    await prepareFully();
    session = { accessToken: 'access', kids: false, market: 'NL' };
    disney.state.series.delete('series-a');
    expect(titlesOf(await prepareFully()).size).toBe(5);
  });
});
