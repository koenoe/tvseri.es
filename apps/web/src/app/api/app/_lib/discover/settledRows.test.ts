import { describe, expect, it } from 'vitest';

import { neverRepeat } from '@/app/(site)/_discover/landing/neverRepeat';

import { settledShows } from './settledRows';

const shows = (...ids: number[]) => ids.map((id) => ({ id }));
const ids = (list: ReadonlyArray<{ id: number }>) => list.map(({ id }) => id);

describe('settledShows', () => {
  it('keeps a row with no switch above it as the web plans it', () => {
    const [, below] = neverRepeat(
      [
        { kind: 'shows', shows: shows(1, 2, 3) },
        { kind: 'shows', shows: shows(2, 3, 4, 5) },
      ],
      20,
      3,
    );
    // two left after the row above: under the minimum, it steps aside
    expect(below && ids(settledShows(below))).toEqual([]);
    const [, kept] = neverRepeat(
      [
        { kind: 'shows', shows: shows(1, 2) },
        { kind: 'shows', shows: shows(2, 3, 4, 5, 6) },
      ],
      20,
    );
    expect(kept && ids(settledShows(kept))).toEqual([3, 4, 5, 6]);
  });

  it('leaves out under a switch what any of its tabs draws, so no tab the app presses repeats one', () => {
    const [, below] = neverRepeat(
      [
        {
          kind: 'tabs',
          switchId: 'kind',
          tabs: { a: shows(1, 2, 3), b: shows(4, 5, 6) },
        },
        { kind: 'shows', shows: shows(1, 4, 7, 8, 9, 10) },
      ],
      20,
      3,
    );
    expect(below && ids(settledShows(below))).toEqual([7, 8, 9, 10]);
  });

  it('cuts a row to what it draws after the drops', () => {
    const [, below] = neverRepeat(
      [
        { kind: 'tabs', switchId: 'kind', tabs: { a: shows(1), b: shows(2) } },
        { kind: 'shows', limit: 2, shows: shows(1, 2, 3, 4, 5) },
      ],
      20,
    );
    expect(below && ids(settledShows(below))).toEqual([3, 4]);
  });

  it('settles each tab of a switch under another switch the same way', () => {
    const [, second] = neverRepeat(
      [
        { kind: 'tabs', switchId: 'one', tabs: { a: shows(1), b: shows(2) } },
        {
          kind: 'tabs',
          switchId: 'two',
          tabs: { c: shows(1, 3), d: shows(2, 4) },
        },
      ],
      20,
    );
    expect(second && ids(settledShows(second, 'c'))).toEqual([3]);
    expect(second && ids(settledShows(second, 'd'))).toEqual([4]);
  });
});
