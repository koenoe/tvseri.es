import { describe, expect, it } from 'vitest';

import { daySize } from './daySize';

const row = (episodes: number) => ({
  episodes: Array.from({ length: episodes }, () => null),
});

describe('daySize: a skipped day’s height, from its rows', () => {
  it('one episode: the card alone (112px, a phone’s 84px)', () => {
    expect(daySize([row(1)])).toEqual({ desktop: 112, phone: 84 });
  });

  it('rows stand 10px apart', () => {
    expect(daySize([row(1), row(1), row(1)])).toEqual({
      desktop: 356,
      phone: 272,
    });
  });

  it('a run of three: the card, its three 36px lines and the list’s foot', () => {
    expect(daySize([row(3)])).toEqual({ desktop: 228, phone: 198 });
  });

  it('a run of two: two lines', () => {
    expect(daySize([row(2)])).toEqual({ desktop: 192, phone: 162 });
  });

  it('a longer run: three lines and the Show all pill under them', () => {
    expect(daySize([row(1), row(12)])).toEqual({
      desktop: 396,
      phone: 340,
    });
  });
});
