import { describe, expect, it } from 'vitest';

import { focusOf, landingTarget } from './targets';

describe('landingTarget', () => {
  it('reads a landing’s path as its kind and slug', () => {
    expect(landingTarget('/decade/2020s')).toEqual({
      kind: 'decade',
      slug: '2020s',
    });
    expect(landingTarget('/duration/long-haul')).toEqual({
      kind: 'duration',
      slug: 'long-haul',
    });
    expect(landingTarget('/network/apple-tv')).toEqual({
      kind: 'network',
      slug: 'apple-tv',
    });
  });

  it('reads a kind’s index (the "All" tiles, Before 1990) with no slug', () => {
    for (const kind of ['country', 'decade', 'language', 'network']) {
      expect(landingTarget(`/${kind}`)).toEqual({ kind, slug: null });
    }
  });

  it('refuses a path that is no landing: a tile must never open nothing', () => {
    expect(() => landingTarget('/person/1')).toThrow();
    expect(() => landingTarget('/genre/crime/more')).toThrow();
    expect(() => landingTarget('genre/crime')).toThrow();
  });
});

describe('focusOf', () => {
  it('reads every position the hub’s tiles use', () => {
    expect(focusOf('center')).toEqual({ x: 0.5, y: 0.5 });
    expect(focusOf('center 25%')).toEqual({ x: 0.5, y: 0.25 });
    expect(focusOf('center 30%')).toEqual({ x: 0.5, y: 0.3 });
    expect(focusOf('center 32%')).toEqual({ x: 0.5, y: 0.32 });
    expect(focusOf('center 35%')).toEqual({ x: 0.5, y: 0.35 });
    expect(focusOf('center 38%')).toEqual({ x: 0.5, y: 0.38 });
    expect(focusOf('center 40%')).toEqual({ x: 0.5, y: 0.4 });
    expect(focusOf('center 50%')).toEqual({ x: 0.5, y: 0.5 });
  });

  it('reads two percentages as x then y', () => {
    expect(focusOf('60% 35%')).toEqual({ x: 0.6, y: 0.35 });
  });

  it('reads keywords on either axis, in either order', () => {
    expect(focusOf('top')).toEqual({ x: 0.5, y: 0 });
    expect(focusOf('bottom')).toEqual({ x: 0.5, y: 1 });
    expect(focusOf('left')).toEqual({ x: 0, y: 0.5 });
    expect(focusOf('right top')).toEqual({ x: 1, y: 0 });
    expect(focusOf('top right')).toEqual({ x: 1, y: 0 });
    expect(focusOf('top 20%')).toEqual({ x: 0.2, y: 0 });
    expect(focusOf('20%')).toEqual({ x: 0.2, y: 0.5 });
  });

  it('keeps a point in the frame, and the centre for what it can’t read', () => {
    expect(focusOf('150% -10%')).toEqual({ x: 1, y: 0 });
    expect(focusOf('')).toEqual({ x: 0.5, y: 0.5 });
    expect(focusOf('10px 20px')).toEqual({ x: 0.5, y: 0.5 });
  });
});
