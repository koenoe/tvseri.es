import { describe, expect, it } from 'vitest';

import { lowerFirst, pluralCapped } from './text';

describe('pluralCapped', () => {
  it('groups thousands and stops at TMDB’s cap', () => {
    expect(pluralCapped(7240, 'series')).toBe('7,240 series');
    expect(pluralCapped(1, 'series')).toBe('1 series');
    expect(pluralCapped(20_001, 'series')).toBe('20,000+ series');
  });
});

describe('lowerFirst', () => {
  it('puts a sentence in the middle of a line', () => {
    expect(lowerFirst('All 10 out')).toBe('all 10 out');
  });
});
