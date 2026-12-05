import { describe, expect, it } from 'vitest';

import { seasonFacts, seasonFactsEstimate, withBinge } from './facts';
import { markEpisodes } from './marks';
import { record, season, view } from './testData';

const RUNTIMES = [37, 30, 28, 32, 36, 33, 30, 29, 34, 42];

function facts(
  watchedCount: number,
  aired = 10,
  skipped: ReadonlyArray<`S${string}E${string}`> = [],
) {
  const watched = Object.fromEntries(
    Array.from({ length: watchedCount }, (_, index) => [
      `S03E${String(index + 1).padStart(2, '0')}`,
      record(1),
    ]),
  );
  const marked = markEpisodes(
    view({
      seasons: [
        { airedEpisodeCount: aired, episodeCount: 10, seasonNumber: 3 },
      ],
      skipped,
      watched,
    }),
    3,
    season(3, 10, RUNTIMES).map((episode) => ({
      ...episode,
      airDate: episode.episodeNumber === 7 ? '2026-11-13' : '2024-06-26',
    })),
    null,
  );
  return seasonFacts(marked, '2024-06-26');
}

describe('seasonFacts', () => {
  it('not started: episodes and the whole runtime', () => {
    expect(facts(0)).toEqual({
      count: '10 episodes',
      date: 'Jun 26, 2024',
      last: { kind: 'clock', text: '5h 31m' },
      skipped: null,
    });
  });

  it('in progress: watched of all and the time left', () => {
    expect(facts(4)).toMatchObject({
      count: '4 of 10 watched',
      last: { kind: 'clock', text: '3h 24m left' },
    });
  });

  it('counts skipped as not watched, says so, and never as time left', () => {
    // E05 (36m) skipped: left is E06 to E10, as Next up counts
    expect(facts(4, 10, ['S03E05'])).toMatchObject({
      count: '4 of 10 watched',
      last: { kind: 'clock', text: '2h 48m left' },
      skipped: '1 skipped',
    });
  });

  it('complete: the eye and Watched', () => {
    expect(facts(10)).toMatchObject({
      count: '10 episodes',
      last: { kind: 'eye', text: 'Watched' },
    });
  });

  it('done through skips (as the season eye has it): Watched, and says the skips', () => {
    expect(facts(9, 10, ['S03E10'])).toEqual({
      count: '10 episodes',
      date: 'Jun 26, 2024',
      last: { kind: 'eye', text: 'Watched' },
      skipped: '1 skipped',
    });
  });

  it('airing: aired only, and the next day in pink', () => {
    expect(facts(0, 6)).toMatchObject({
      count: '0 of 6 watched',
      date: 'Jun 26, 2024',
      last: { kind: 'pink', text: 'Next E07 Fri' },
    });
  });

  it('announced with a premiere date: the date and the pink next day', () => {
    const marked = markEpisodes(
      view({
        seasons: [{ airedEpisodeCount: 0, episodeCount: 9, seasonNumber: 5 }],
      }),
      5,
      season(5, 9).map((episode) => ({ ...episode, airDate: '2027-06-01' })),
      null,
    );
    expect(seasonFacts(marked, '')).toEqual({
      count: '9 episodes',
      date: 'Jun 1, 2027',
      last: { kind: 'pink', text: 'Next E01 Tue' },
      skipped: null,
    });
  });

  it('announced without any date: "Announced"', () => {
    const marked = markEpisodes(
      view({
        seasons: [{ airedEpisodeCount: 0, episodeCount: 9, seasonNumber: 5 }],
      }),
      5,
      season(5, 9).map((episode) => ({ ...episode, airDate: '' })),
      null,
    );
    expect(seasonFacts(marked, '')).toEqual({
      count: '9 episodes',
      date: 'Announced',
      last: { kind: 'pink', text: 'Next E01' },
      skipped: null,
    });
  });

  it('signed out, an airing season counts its episodes, not "0 of 6 watched"', () => {
    expect(facts(0, 6)).toMatchObject({ count: '0 of 6 watched' });
    const marked = markEpisodes(
      view({
        seasons: [{ airedEpisodeCount: 6, episodeCount: 10, seasonNumber: 3 }],
      }),
      3,
      season(3, 10, RUNTIMES),
      null,
    );
    expect(seasonFacts(marked, '2024-06-26', false)).toMatchObject({
      count: '10 episodes',
    });
  });
});

describe('seasonFacts: a full-season drop', () => {
  // Every episode dated the same day; the show's count says only E01 aired.
  const drop = season(1, 8, Array(8).fill(0)).map((episode) => ({
    ...episode,
    airDate: '2026-11-13',
    hasAired: true,
  }));
  const marked = markEpisodes(
    view({
      seasons: [{ airedEpisodeCount: 1, episodeCount: 8, seasonNumber: 1 }],
    }),
    1,
    drop,
    { episodeNumber: 1, seasonNumber: 1 },
  );

  it('counts every episode as out by its own air date', () => {
    expect(marked.map((item) => item.mark)).toEqual([
      'next',
      'open',
      'open',
      'open',
      'open',
      'open',
      'open',
      'open',
    ]);
  });

  it('invents no runtime when the API has none', () => {
    expect(seasonFacts(marked, '2026-11-13')).toEqual({
      count: '8 episodes',
      date: 'Nov 13, 2026',
      last: null,
      skipped: null,
    });
  });
});

describe('seasonFactsEstimate', () => {
  const progress = (watched: number, aired = 10, skipped = 0) => ({
    aired,
    skipped,
    total: 10,
    watched,
  });

  it('reads like the facts it stands in for, times as stand-ins', () => {
    expect(seasonFactsEstimate(progress(4), '2024-06-26', true)).toEqual({
      count: '4 of 10 watched',
      date: 'Jun 26, 2024',
      last: { kind: 'clock', text: '0h 00m left' },
      skipped: null,
    });
    expect(seasonFactsEstimate(progress(0), '2024-06-26', true)).toEqual({
      count: '10 episodes',
      date: 'Jun 26, 2024',
      last: { kind: 'clock', text: '0h 00m' },
      skipped: null,
    });
    expect(seasonFactsEstimate(progress(10), '2024-06-26', true).last).toEqual({
      kind: 'eye',
      text: 'Watched',
    });
  });

  it('an airing season: the count of aired episodes and the next day, signed out the episode count', () => {
    expect(
      seasonFactsEstimate(progress(2, 6), '2026-10-02', true),
    ).toMatchObject({ count: '2 of 6 watched', last: { kind: 'pink' } });
    expect(seasonFactsEstimate(progress(0, 6), '2026-10-02', false).count).toBe(
      '10 episodes',
    );
  });

  it('carries the skipped fact; done through skips reads Watched, as the line does', () => {
    expect(seasonFactsEstimate(progress(9, 10, 1), '2023-06-22', true)).toEqual(
      {
        count: '10 episodes',
        date: 'Jun 22, 2023',
        last: { kind: 'eye', text: 'Watched' },
        skipped: '1 skipped',
      },
    );
    expect(seasonFactsEstimate(progress(4, 10, 1), '2023-06-22', true)).toEqual(
      {
        count: '4 of 10 watched',
        date: 'Jun 22, 2023',
        last: { kind: 'clock', text: '0h 00m left' },
        skipped: '1 skipped',
      },
    );
  });
});

describe('withBinge: the season header’s binge day', () => {
  // airing: 6 of 10 out, E07 next on Fri Nov 13
  const airing = facts(0, 6);
  const binge = { count: 10, date: '2026-12-18', season: 3 };
  const undated = { ...binge, date: null };
  const waiting = { at: 1, season: 3, until: '2026-12-18' };

  it('says when all of it is out, for everyone, after the next day', () => {
    expect(withBinge(airing, binge, null)).toMatchObject({
      binge: 'All 10 out Dec 18',
      last: { kind: 'pink', text: 'Next E07 Fri' },
    });
  });

  it('no date yet: only the next day', () => {
    expect(withBinge(airing, undated, null)).toMatchObject({
      binge: null,
      last: { kind: 'pink', text: 'Next E07 Fri' },
    });
  });

  it('while the viewer waits: the waiting text takes the next day’s place', () => {
    expect(withBinge(airing, binge, waiting)).toEqual({
      binge: 'Waiting to binge · all 10 out Dec 18',
      count: '0 of 6 watched',
      date: 'Jun 26, 2024',
      last: null,
      skipped: null,
    });
  });

  it('waiting with no date yet: the wait alone, no next day', () => {
    expect(withBinge(airing, undated, waiting)).toMatchObject({
      binge: 'Waiting to binge · all 10 out: date to come',
      last: null,
    });
  });

  it('no binge day (not the airing season): the facts as they are', () => {
    expect(withBinge(airing, null, null)).toEqual({ ...airing, binge: null });
  });

  it('the placeholder takes the same slots: no stand-in next day while waiting', () => {
    const estimate = seasonFactsEstimate(
      { aired: 6, skipped: 0, total: 10, watched: 0 },
      '2024-06-26',
      true,
    );
    expect(withBinge(estimate, binge, waiting)).toEqual({
      binge: 'Waiting to binge · all 10 out Dec 18',
      count: '0 of 6 watched',
      date: 'Jun 26, 2024',
      last: null,
      skipped: null,
    });
    expect(withBinge(estimate, binge, null).last).toEqual({
      kind: 'pink',
      text: 'Next E00 Thu',
    });
  });
});

describe('seasonFacts: a mid-season break', () => {
  const onBreak = (backDate: string) => {
    const episodes = season(1, 16).map((episode) => ({
      ...episode,
      airDate: episode.episodeNumber <= 6 ? '2026-10-01' : backDate,
      ...(episode.episodeNumber === 6 && {
        episodeType: 'mid-season' as const,
      }),
    }));
    return seasonFacts(
      markEpisodes(
        view({
          seasons: [
            { airedEpisodeCount: 6, episodeCount: 16, seasonNumber: 1 },
          ],
        }),
        1,
        episodes,
        null,
      ),
      '2026-10-01',
    );
  };

  it('says it is on break, and when it is back', () => {
    expect(onBreak('2027-01-09').last).toEqual({
      kind: 'pink',
      text: 'On break · back Jan 9',
    });
  });

  it('says so with the rest not dated yet', () => {
    expect(onBreak('').last).toEqual({
      kind: 'pink',
      text: 'On break · rest not dated',
    });
  });
});
