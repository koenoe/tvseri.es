import { SeriesFactsSchema } from '@tvseri.es/schemas';
import * as v from 'valibot';
import { describe, expect, it, vi } from 'vitest';

import { getShow } from '@/lib/catalogue';
import { getSeriesFacts, getSeriesFactsReport } from '@/lib/seriesFacts';
import { getSeriesRuntimesOf } from '@/lib/seriesRuntimes';
import { onTmdb, requestedUrls, resetRequests } from './fakeHttp';
import { fakeShow } from './fixtures/tmdb';
import { tmdbEpisode } from './library';

/** The parts of `/tv/:id` the series' one shared read appends */
const BUNDLE = 'external_ids,content_ratings,watch/providers';

describe('series facts', () => {
  // No route answers the facts as they are: they are the cached input of
  // the overview, Coming up and the ledger, so the schema is held to what
  // the read builds, fresh and from the Cache table
  it('keeps exactly the shape SeriesFactsSchema describes, fresh and cached', async () => {
    fakeShow({
      extra: {
        backdrop_path: '/b.jpg',
        external_ids: { imdb_id: 'tt0903747' },
        genre_ids: [18],
        networks: [{ id: 174, logo_path: '/amc.png', name: 'AMC' }],
        next_episode_to_air: tmdbEpisode(2, 4, '2026-12-01'),
        type: 'Scripted',
      },
      id: 1396,
      seasons: [
        { airDate: '2008-01-20', episodes: 7, finale: true },
        { airDate: '2026-11-10', aired: 3, episodes: 10 },
      ],
      status: 'Returning Series',
    });
    fakeShow({ id: 2, seasons: [] });

    const fresh = await getSeriesFacts([1396, 2]);
    onTmdb('/tv/1396', {}, { status: 500 });
    const cached = await getSeriesFacts([1396, 2]);

    for (const facts of [...fresh.values(), ...cached.values()]) {
      expect(v.parse(SeriesFactsSchema, facts)).toEqual(facts);
    }
    expect(fresh.get(1396)?.nextEpisodeToAir).not.toBeNull();
    expect(fresh.size).toBe(2);
  });

  it('distinguishes an untimed episode from a hole and forgets the hole when TMDB fills it', async () => {
    vi.useFakeTimers({ now: Date.UTC(2026, 9, 10), toFake: ['Date'] });
    const id = 431;
    const season = {
      airDate: '2020-01-01',
      episodes: 3,
      numbers: [1, 3, 4],
      runtimes: [20, 0, 40],
    };
    fakeShow({
      extra: { last_episode_to_air: tmdbEpisode(1, 3, '2020-02-01') },
      id,
      seasons: [season],
      status: 'Returning Series',
    });
    const read = async () => (await getSeriesFactsReport([id])).facts.get(id);
    const facts = await read();
    expect(facts?.seasons[0]?.episodeNumbers).toEqual([1, 3, 4]);
    expect(v.parse(SeriesFactsSchema, facts)).toEqual(facts);
    expect(facts?.totalRuntime).toBe(90);
    expect((await getSeriesRuntimesOf(id))?.[1]).toEqual([20, 0, 0, 40]);
    resetRequests();
    expect((await getShow(id, { colour: true }))?.seasons?.[0]).toMatchObject({
      episodeNumbers: [1, 3, 4],
      numberOfAiredEpisodes: 2,
    });
    expect(
      requestedUrls().filter((u) => u.pathname.startsWith('/3/tv/')),
    ).toHaveLength(0);
    vi.setSystemTime(Date.UTC(2026, 9, 12));
    fakeShow({ id, seasons: [{ airDate: season.airDate, episodes: 4 }] });
    expect((await read())?.seasons[0]?.episodeNumbers).toBeUndefined();
  });

  it('keeps a leading hole and a gap beyond the first appended seasons', async () => {
    const id = 493;
    const airDate = '2020-01-01';
    fakeShow({
      id,
      seasons: [
        { airDate, episodes: 3, numbers: [2, 3, 4] },
        ...Array.from({ length: 16 }, () => ({ airDate, episodes: 1 })),
        { airDate, episodes: 3, numbers: [1, 3, 4] },
      ],
    });
    const show = (await getSeriesFacts([id])).get(id);
    expect(show?.seasons[0]).toMatchObject({ firstEpisodeNumber: 2 });
    expect(show?.seasons.at(-1)?.episodeNumbers).toEqual([1, 3, 4]);
    expect(show?.seasons[1]).not.toHaveProperty('episodeNumbers');
  });

  it('reads the facts of many shows, cached after', async () => {
    fakeShow({
      extra: {
        episode_run_time: [45, 55],
        networks: [{ id: 49, logo_path: '/hbo.png', name: 'HBO' }],
        origin_country: ['US'],
        original_language: 'en',
        type: 'Miniseries',
      },
      id: 87108,
      name: 'Chernobyl',
      seasons: [{ airDate: '2019-05-06', episodes: 5, runtime: 60 }],
    });

    const first = await getSeriesFacts([87108, 999]);
    expect(first.get(999)).toBeUndefined();
    expect(first.get(87108)).toMatchObject({
      episodeRuntime: 60,
      id: 87108,
      networks: [{ id: 49, name: 'HBO' }],
      numberOfEpisodes: 5,
      originCountries: ['US'],
      seasons: [{ episodeCount: 5, seasonNumber: 1 }],
      title: 'Chernobyl',
      totalRuntime: 300,
      type: 'Miniseries',
    });

    // Served from the Cache table now, even with TMDB gone
    onTmdb('/tv/87108', {}, { status: 500 });
    const second = await getSeriesFacts([87108]);
    expect(second.get(87108)).toEqual(first.get(87108));
  });

  it('carries each season’s first episode number where TMDB numbers on across seasons', async () => {
    fakeShow({
      id: 31910,
      numberedOn: true,
      seasons: [
        { airDate: '2007-02-15', episodes: 32 },
        { airDate: '2007-10-04', episodes: 21 },
        { airDate: '2008-03-20', episodes: 18 },
      ],
    });
    fakeShow({
      id: 1396,
      seasons: [
        { airDate: '2008-01-20', episodes: 7 },
        { airDate: '2009-03-08', episodes: 13 },
      ],
    });

    const facts = await getSeriesFacts([31910, 1396]);
    expect(facts.get(31910)?.seasons).toEqual([
      { airDate: '2007-02-15', episodeCount: 32, seasonNumber: 1 },
      {
        airDate: '2007-10-04',
        episodeCount: 21,
        firstEpisodeNumber: 33,
        seasonNumber: 2,
      },
      {
        airDate: '2008-03-20',
        episodeCount: 18,
        firstEpisodeNumber: 54,
        seasonNumber: 3,
      },
    ]);
    expect(facts.get(1396)?.seasons).toEqual([
      { airDate: '2008-01-20', episodeCount: 7, seasonNumber: 1 },
      { airDate: '2009-03-08', episodeCount: 13, seasonNumber: 2 },
    ]);
  });

  it("sums the episodes' own runtimes, not one long finale times the count", async () => {
    // The Wire-like: no typical runtime, a 93-minute series finale, an
    // episode TMDB has no runtime for, and long specials that don't count
    const sixty = (count: number) => Array.from({ length: count }, () => 60);
    fakeShow({
      extra: { episode_run_time: [] },
      id: 1438,
      seasons: [
        { airDate: '2002-06-02', episodes: 13, runtime: 60 },
        {
          airDate: '2003-06-01',
          episodes: 12,
          runtimes: [60, 60, 0, ...sixty(9)],
        },
        { airDate: '2004-09-19', episodes: 12, runtime: 58 },
        { airDate: '2006-09-10', episodes: 13, runtime: 60 },
        { airDate: '2008-01-06', episodes: 10, runtimes: [...sixty(9), 93] },
      ],
      specials: { airDate: '2005-01-01', episodes: 2, runtime: 120 },
    });
    onTmdb('/tv/1438', {
      ...(await (await fetch('https://api.themoviedb.org/3/tv/1438')).json()),
      last_episode_to_air: {
        air_date: '2008-03-09',
        episode_number: 10,
        id: 1,
        runtime: 93,
        season_number: 5,
      },
    });

    const facts = (await getSeriesFacts([1438])).get(1438);
    // 780 + 720 (the unknown one at its season's 60) + 696 + 780 + 633
    expect(facts).toMatchObject({
      episodeRuntime: 60,
      numberOfEpisodes: 60,
      totalRuntime: 3609,
    });
  });

  it('falls back to the last episode runtime when TMDB has no episode runtimes', async () => {
    fakeShow({
      extra: { episode_run_time: [] },
      id: 1,
      seasons: [{ airDate: '2019-05-06', episodes: 4, runtime: 0 }],
    });
    onTmdb('/tv/1', {
      ...(await (await fetch('https://api.themoviedb.org/3/tv/1')).json()),
      last_episode_to_air: {
        air_date: '2019-05-27',
        episode_number: 4,
        id: 1,
        runtime: 28,
        season_number: 1,
      },
    });
    const facts = await getSeriesFacts([1]);
    expect(facts.get(1)).toMatchObject({
      episodeRuntime: 28,
      totalRuntime: 112,
    });
  });

  it('reads every season once, shared with the show page; a refresh of a settled show reads none', async () => {
    vi.useFakeTimers({ now: Date.UTC(2026, 10, 1), toFake: ['Date'] });
    fakeShow({
      extra: { episode_run_time: [] },
      id: 456,
      seasons: Array.from({ length: 21 }, (_, index) => ({
        airDate: `${1990 + index}-01-01`,
        episodes: 2,
        runtime: index < 19 ? 22 : 30,
      })),
    });
    const appends = () =>
      requestedUrls().map((url) => url.searchParams.get('append_to_response'));
    resetRequests();

    const facts = (await getSeriesFactsReport([456])).facts.get(456);
    // 19 seasons × 2 × 22 + 2 × 2 × 30
    expect(facts?.totalRuntime).toBe(956);
    // Seasons 1…17 in the series' one call, the rest in one more
    expect(appends()).toEqual([
      [BUNDLE, ...Array.from({ length: 17 }, (_, i) => `season/${i + 1}`)].join(
        ',',
      ),
      'season/18,season/19,season/20,season/21',
    ]);

    // The show page's time left: already stored
    resetRequests();
    expect((await getSeriesRuntimesOf(456))?.[21]).toEqual([30, 30]);
    expect(requestedUrls()).toHaveLength(0);

    // A day on: the details again, no season
    vi.setSystemTime(Date.UTC(2026, 10, 3));
    resetRequests();
    expect(
      (await getSeriesFactsReport([456])).facts.get(456)?.totalRuntime,
    ).toBe(956);
    expect(appends()).toEqual([BUNDLE]);
    vi.useRealTimers();
  });

  it('reads only a new season on a refresh, and keeps the stored facts when it fails', async () => {
    vi.useFakeTimers({ now: Date.UTC(2026, 10, 1), toFake: ['Date'] });
    const first = { airDate: '2019-01-01', episodes: 2, runtime: 40 };
    fakeShow({ id: 12, seasons: [first] });
    await getSeriesFactsReport([12]);
    fakeShow({
      id: 12,
      seasons: [first, { airDate: '2020-01-01', episodes: 2, runtime: 50 }],
    });
    vi.setSystemTime(Date.UTC(2026, 10, 3));
    resetRequests();

    const { facts } = await getSeriesFactsReport([12]);
    expect(facts.get(12)?.totalRuntime).toBe(180);
    expect(
      requestedUrls().map((url) => url.searchParams.get('append_to_response')),
    ).toEqual([BUNDLE, 'season/2']);

    // A third season whose read fails: the facts stored a day ago stand
    fakeShow({
      id: 12,
      seasons: [
        first,
        { airDate: '2020-01-01', episodes: 2, runtime: 50 },
        { airDate: '2021-01-01', episodes: 2, runtime: 60 },
      ],
    });
    onTmdb(
      '/tv/12',
      {},
      { query: { append_to_response: 'season/3' }, status: 500 },
    );
    vi.setSystemTime(Date.UTC(2026, 10, 5));
    const after = await getSeriesFactsReport([12]);
    expect(after.facts.get(12)?.totalRuntime).toBe(180);
    vi.useRealTimers();
  });

  it('reads a show numbered by year by the seasons its details list, once', async () => {
    vi.useFakeTimers({ now: Date.UTC(2026, 10, 1), toFake: ['Date'] });
    const yearSeason = {
      episodes: [1, 2].map((number) => ({
        episode_number: number,
        runtime: 25,
      })),
    };
    onTmdb('/tv/77', {
      id: 77,
      name: 'Yearly',
      'season/2024': yearSeason,
      'season/2025': yearSeason,
      seasons: [2024, 2025].map((year) => ({
        air_date: `${year}-01-01`,
        episode_count: 2,
        season_number: year,
      })),
    });
    resetRequests();

    expect((await getSeriesFactsReport([77])).facts.get(77)?.totalRuntime).toBe(
      100,
    );
    const appends = () =>
      requestedUrls().map((url) => url.searchParams.get('append_to_response'));
    // Seasons 1…17 blind first, then the ones the answer lists
    expect(appends()).toHaveLength(2);
    expect(appends()[1]).toBe('season/2024,season/2025');

    vi.setSystemTime(Date.UTC(2026, 10, 3));
    resetRequests();
    expect((await getSeriesFactsReport([77])).facts.get(77)?.totalRuntime).toBe(
      100,
    );
    expect(appends()).toEqual([BUNDLE]);
    vi.useRealTimers();
  });

  it('reads a show TMDB refuses the blind seasons for with the plain details call', async () => {
    fakeShow({
      id: 5,
      seasons: [{ airDate: '2019-05-06', episodes: 3, runtime: 40 }],
    });
    onTmdb(
      '/tv/5',
      { status_code: 34 },
      {
        query: {
          append_to_response: [
            BUNDLE,
            ...Array.from({ length: 17 }, (_, i) => `season/${i + 1}`),
          ].join(','),
        },
        status: 404,
      },
    );

    expect((await getSeriesFacts([5])).get(5)?.totalRuntime).toBe(120);
  });

  it('has no total for a show with no episodes yet', async () => {
    fakeShow({
      extra: { episode_run_time: [45] },
      id: 6,
      seasons: [],
      status: 'Planned',
    });

    expect((await getSeriesFacts([6])).get(6)?.totalRuntime).toBeNull();
  });

  it('fails the read when the runtimes cannot be read, rather than store a guess', async () => {
    fakeShow({
      id: 456,
      seasons: Array.from({ length: 21 }, () => ({
        airDate: '2000-01-01',
        episodes: 2,
      })),
    });
    // Seasons 1…17 come back with the details; the rest's call fails
    onTmdb(
      '/tv/456',
      { status_message: 'boom' },
      {
        query: {
          append_to_response: 'season/18,season/19,season/20,season/21',
        },
        status: 500,
      },
    );

    const { facts, failed } = await getSeriesFactsReport([456]);
    expect(facts.has(456)).toBe(false);
    expect([...failed]).toEqual([456]);
  });

  it('reports the shows TMDB failed to answer apart from the ones it does not know', async () => {
    fakeShow({ id: 1, seasons: [{ airDate: '2019-05-06', episodes: 4 }] });
    onTmdb('/tv/2', { status_message: 'boom' }, { status: 500 });

    const { facts, failed } = await getSeriesFactsReport([1, 2, 999]);

    expect([...facts.keys()]).toEqual([1]);
    expect([...failed]).toEqual([2]);
  });
});
