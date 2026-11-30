import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { type DatedState, playsOf } from './plays';
import type { DisneyTitle } from './titles';

/**
 * The rules on synthetic plays shaped like the research's: a binge left at
 * the 3% floor with gaps that match the runtimes, a lone floor, browsing.
 */

const MINUTE = 60_000;
const AT = Date.parse('2024-05-11T18:00:00Z');

const episodeOf = (
  number: number,
  over: Partial<DisneyTitle> = {},
): DisneyTitle => ({
  episode: number,
  key: `ep-${over.seriesId ?? 'a'}-${number}`,
  pid: `pid-${over.seriesId ?? 'a'}-${number}`,
  runtime: 25 * 60,
  season: 1,
  series: 'Series A',
  seriesId: 'a',
  title: `Episode ${number}`,
  ...over,
});

const filmOf = (key: string): DisneyTitle => ({
  key,
  pid: `pid-${key}`,
  runtime: 100 * 60,
  title: `Film ${key}`,
});

const played = (
  title: DisneyTitle,
  watchedAt: number,
  over: Partial<DatedState> = {},
): Readonly<{ state: DatedState; title: DisneyTitle }> => ({
  state: {
    percent: 100,
    playhead: 0,
    secondsRemaining: 0,
    watchedAt,
    ...over,
  },
  title,
});

/** Left at the floor: 3%, nothing played on */
const FLOOR = { percent: 3, playhead: 0, secondsRemaining: 0 };

const finishedKeys = (plays: ReturnType<typeof playsOf>) =>
  plays.filter(({ finished }) => finished).map(({ title }) => title.key);

describe('playsOf', () => {
  it('counts 100% with nothing left as finished, at its date', () => {
    expect(playsOf([played(episodeOf(1), AT)])).toEqual([
      { finished: true, title: episodeOf(1), watchedAt: AT },
    ]);
  });

  it('counts a play that reached the credits as finished, as HBO Max’s do', () => {
    const plays = playsOf([
      // 96%, 100 s left of 45 minutes: the credits
      played(episodeOf(1), AT, {
        percent: 96,
        playhead: 2600,
        secondsRemaining: 100,
      }),
      // 74%, 25 minutes left: stopped part way
      played(filmOf('f'), AT + MINUTE, {
        percent: 74,
        playhead: 4500,
        secondsRemaining: 1500,
      }),
    ]);
    expect(finishedKeys(plays)).toEqual(['ep-a-1']);
  });

  // The autoplay rollover leaves each episode at 3%: back to back, a gap
  // the length of the episode is a whole viewing
  it('counts a binge left at the floor as finished, the first episode too', () => {
    const runtime = 25 * MINUTE;
    const plays = playsOf(
      [1, 2, 3, 4].map((number) =>
        played(episodeOf(number), AT + number * runtime, FLOOR),
      ),
    );
    expect(finishedKeys(plays).sort()).toEqual([
      'ep-a-1',
      'ep-a-2',
      'ep-a-3',
      'ep-a-4',
    ]);
  });

  it('allows the gap a little slack either way (credits skipped, a pause)', () => {
    const runtime = 40 * MINUTE;
    const plays = playsOf([
      played(episodeOf(1, { runtime: 2400 }), AT, FLOOR),
      played(episodeOf(2, { runtime: 2400 }), AT + runtime - 4 * MINUTE, FLOOR),
      played(episodeOf(3, { runtime: 2400 }), AT + 2 * runtime + MINUTE, FLOOR),
    ]);
    expect(finishedKeys(plays)).toHaveLength(3);
  });

  it('leaves a lone floor episode unfinished, for review', () => {
    const plays = playsOf([
      played(episodeOf(7), AT, FLOOR),
      // The next one hours later
      played(episodeOf(8), AT + 200 * MINUTE),
    ]);
    expect(plays.find(({ title }) => title.key === 'ep-a-7')).toMatchObject({
      finished: false,
    });
  });

  // Starting episodes a minute apart is browsing, not watching
  it('leaves episodes started minutes apart unfinished', () => {
    const plays = playsOf([
      played(episodeOf(1), AT, FLOOR),
      played(episodeOf(2), AT + 2 * MINUTE, FLOOR),
    ]);
    expect(finishedKeys(plays)).toEqual([]);
  });

  it('pairs only episodes of one series', () => {
    const plays = playsOf([
      played(episodeOf(1), AT, FLOOR),
      played(
        episodeOf(1, { series: 'Series B', seriesId: 'b' }),
        AT + 25 * MINUTE,
        FLOOR,
      ),
    ]);
    expect(finishedKeys(plays)).toEqual([]);
  });

  it('can’t tell a floor episode with no runtime, or a floor film', () => {
    const plays = playsOf([
      played(episodeOf(1, { runtime: undefined }), AT, FLOOR),
      played(episodeOf(2, { runtime: undefined }), AT + 25 * MINUTE, FLOOR),
      played(filmOf('f'), AT + 300 * MINUTE, FLOOR),
    ]);
    expect(finishedKeys(plays)).toEqual([]);
  });

  // A floor reads as "0 s left" next to a 0 s playhead: the credits rule
  // would call it finished on its own
  it('tests the floor before the credits rule', () => {
    expect(
      playsOf([
        played(episodeOf(1, { runtime: undefined }), AT, {
          percent: 3,
          playhead: 0,
          secondsRemaining: 10,
        }),
      ]),
    ).toMatchObject([{ finished: false }]);
  });

  it('lists newest first, ties by key', () => {
    const plays = playsOf([
      played(episodeOf(1), AT),
      played(episodeOf(3), AT + MINUTE),
      played(episodeOf(2), AT + MINUTE),
    ]);
    expect(plays.map(({ title }) => title.key)).toEqual([
      'ep-a-2',
      'ep-a-3',
      'ep-a-1',
    ]);
  });
});

describe('playsOf (property)', () => {
  const play = fc.record({
    episode: fc.integer({ max: 12, min: 1 }),
    film: fc.boolean(),
    percent: fc.oneof(
      fc.constant(3),
      fc.constant(100),
      fc.integer({ max: 100, min: 0 }),
    ),
    playhead: fc.oneof(fc.constant(0), fc.integer({ max: 4000, min: 0 })),
    remaining: fc.integer({ max: 4000, min: 0 }),
    series: fc.constantFrom('a', 'b'),
    watchedAt: fc.integer({ max: AT + 1000 * MINUTE, min: AT }),
  });

  it('keeps every play once, newest first, whatever order they come in', () => {
    fc.assert(
      fc.property(fc.array(play, { maxLength: 30 }), (raw) => {
        const input = raw.map((each, n) =>
          played(
            each.film
              ? filmOf(`f${n}`)
              : episodeOf(each.episode, {
                  key: `k${n}`,
                  seriesId: each.series,
                }),
            each.watchedAt,
            {
              percent: each.percent,
              playhead: each.playhead,
              secondsRemaining: each.remaining,
            },
          ),
        );
        const plays = playsOf(input);
        const reversed = playsOf([...input].reverse());
        expect(plays).toEqual(reversed);
        expect(plays.map(({ title }) => title.key).sort()).toEqual(
          input.map(({ title }) => title.key).sort(),
        );
        for (let at = 1; at < plays.length; at++) {
          expect(plays[at - 1]?.watchedAt).toBeGreaterThanOrEqual(
            plays[at]?.watchedAt ?? 0,
          );
        }
        for (const each of plays) {
          const source = input.find(
            ({ title }) => title.key === each.title.key,
          );
          if (
            source?.state.percent === 100 &&
            source.state.secondsRemaining === 0
          ) {
            expect(each.finished).toBe(true);
          }
        }
      }),
      { numRuns: 200, seed: 20261130 },
    );
  });
});
