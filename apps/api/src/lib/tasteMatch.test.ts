import type { LibraryIds } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import { computeTaste, newToViewer, newToViewerPicks } from './tasteMatch';

const library = (
  overrides: Partial<LibraryIds>,
): LibraryIds & { stopped: ReadonlyArray<number> } => ({
  favorites: [],
  inProgress: [],
  stopped: [],
  watched: [],
  watchlist: [],
  ...overrides,
});

const range = (count: number, from = 1) =>
  Array.from({ length: count }, (_, index) => from + index);

const finishedBoth = (count: number) =>
  computeTaste(
    library({ watched: range(count) }),
    library({ watched: range(count) }),
  );

describe('computeTaste', () => {
  it('has no level under 5 shared shows', () => {
    expect(finishedBoth(4)).toMatchObject({
      level: null,
      sharedCount: 4,
    });
  });

  it.each([
    [5, 'low'],
    [10, 'medium'],
    [18, 'high'],
    [28, 'very-high'],
    [40, 'super'],
  ])('%i shows both finished is %s', (count, level) => {
    expect(finishedBoth(count)).toMatchObject({ level });
  });

  it('is very low when five shows are only shared as "watching"', () => {
    const watching = library({ inProgress: range(5) });

    expect(computeTaste(watching, watching)).toMatchObject({
      level: 'very-low',
      score: 5,
    });
  });

  it('weighs both favourited over both finished over both watching', () => {
    const taste = computeTaste(
      library({ favorites: [3], inProgress: [1], watched: [2, 4] }),
      library({ favorites: [3], inProgress: [1, 4], watched: [2] }),
    );

    expect(taste).toMatchObject({ score: 3 + 2 + 1 + 1, sharedCount: 4 });
    expect(taste.sharedShowIds).toEqual([3, 2, 1, 4]);
  });

  it('counts a favourited show as shared even when unwatched', () => {
    const taste = computeTaste(
      library({ favorites: [7] }),
      library({ watched: [7] }),
    );

    expect(taste.sharedShowIds).toEqual([7]);
  });

  it('is symmetric', () => {
    const a = library({ favorites: [1, 2], watched: [3, 4, 5, 6] });
    const b = library({ favorites: [2], inProgress: [1], watched: [3, 4, 5] });

    expect(computeTaste(a, b)).toEqual(computeTaste(b, a));
  });

  describe('stopped', () => {
    it('both stopped weighs as both favourited, listed after the favourites', () => {
      const taste = computeTaste(
        library({
          favorites: [9],
          inProgress: [1],
          stopped: [1],
          watched: [2],
        }),
        library({
          favorites: [9],
          inProgress: [1],
          stopped: [1],
          watched: [2],
        }),
      );

      expect(taste).toMatchObject({ score: 3 + 3 + 2, sharedCount: 3 });
      expect(taste.sharedShows).toEqual([
        { id: 9, relation: 'both-favourite' },
        { id: 1, relation: 'both-stopped' },
        { id: 2, relation: 'both-finished' },
      ]);
    });

    it('a stop one of them made is no agreement: neither scored nor shared', () => {
      const taste = computeTaste(
        library({ inProgress: [1, 2], stopped: [1] }),
        library({ inProgress: [1, 2] }),
      );

      expect(taste).toMatchObject({ score: 1, sharedCount: 1 });
      expect(taste.sharedShowIds).toEqual([2]);
    });

    it('a stop the other finished is no agreement either', () => {
      expect(
        computeTaste(
          library({ stopped: [1], watched: [1] }),
          library({ watched: [1] }),
        ),
      ).toMatchObject({ score: 0, sharedCount: 0 });
    });

    it('a heart they share wins over a stop', () => {
      expect(
        computeTaste(
          library({ favorites: [1], stopped: [1] }),
          library({ favorites: [1] }),
        ).sharedShows,
      ).toEqual([{ id: 1, relation: 'both-favourite' }]);
    });

    it('five shared stops are enough for a level', () => {
      const quit = library({ inProgress: range(5), stopped: range(5) });
      expect(computeTaste(quit, quit)).toMatchObject({
        level: 'low',
        score: 15,
        sharedCount: 5,
      });
    });

    it('is symmetric', () => {
      const a = library({
        inProgress: [1, 2, 3],
        stopped: [1, 2],
        watched: [4],
      });
      const b = library({ inProgress: [1, 2], stopped: [1], watched: [3, 4] });
      expect(computeTaste(a, b)).toEqual(computeTaste(b, a));
    });
  });
});

describe('newToViewer', () => {
  it('is his favourites and finished shows that are in none of the viewer lists', () => {
    expect(
      newToViewer(
        library({ favorites: [1], watched: [2], watchlist: [9] }),
        library({ favorites: [1, 10, 9], watched: [2, 11, 12] }),
      ),
    ).toEqual([10, 11, 12]);
  });
});

describe('newToViewerPicks', () => {
  it('never offers a show the owner stopped as one they are watching', () => {
    expect(
      newToViewerPicks(
        library({}),
        library({ favorites: [3], inProgress: [1, 2, 3], stopped: [2, 3] }),
      ),
    ).toEqual([
      // a heart beats a stop
      { id: 3, reason: 'favourite' },
      { id: 1, reason: 'watching' },
    ]);
  });
});
