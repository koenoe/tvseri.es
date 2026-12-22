import type { Circle, TvSeries } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import {
  circleCandidates,
  pickWords,
  popularCandidates,
} from './borrowedPicks';

const series = (id: number) =>
  ({
    id,
    numberOfSeasons: 2,
    status: 'Ended',
    title: `Series ${id}`,
  }) as TvSeries;

const circle = (kinds: ReadonlyArray<'favourite' | 'finished'>) =>
  ({
    followingCount: 1,
    picks: kinds.map((kind, index) => ({
      kind,
      people: Array.from({ length: index + 1 }),
      show: { id: index + 1 },
    })),
  }) as unknown as Circle;

describe('what an empty Up next borrows', () => {
  it('offers the first three of the circle, each with who it comes from', () => {
    const picks = circleCandidates(
      circle(['finished', 'favourite', 'finished', 'finished']),
    );
    expect(picks).toEqual([
      { circle: true, id: 1, line: 'Finished by 1 person you follow' },
      { circle: true, id: 2, line: 'A favourite of 2 people you follow' },
      { circle: true, id: 3, line: 'Finished by 3 people you follow' },
    ]);
    expect(circleCandidates(null)).toEqual([]);
  });

  it('offers the first three of Popular this week, with the list’s own copy', () => {
    const shows = [1, 2, 3, 4].map(series);
    expect(popularCandidates(shows)).toEqual(
      shows.slice(0, 3).map((listed) => ({
        circle: false,
        id: listed.id,
        line: 'Popular this week',
        listed,
      })),
    );
  });

  it('words the first episode, and leaves out a runtime it does not know', () => {
    const [candidate] = popularCandidates([series(1)]);
    if (!candidate) {
      throw new Error('no candidate');
    }
    const episodes = [{ runtime: 65, title: 'Pilot' }] as never;
    expect(pickWords(candidate, series(1), { episodes })).toEqual({
      code: 'S01E01',
      episodeTitle: 'Pilot',
      facts: [
        { kind: 'runtime', text: '1h 5m' },
        { kind: 'seasons', text: '2 seasons, complete' },
        { highlight: true, kind: 'trending', text: 'Popular this week' },
      ],
    });
    const unread = pickWords(candidate, series(1), null);
    expect(unread.episodeTitle).toBe('Series 1');
    expect(unread.facts.map((fact) => fact.kind)).toEqual([
      'seasons',
      'trending',
    ]);
  });
});
