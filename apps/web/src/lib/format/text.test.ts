import { describe, expect, it } from 'vitest';

import { pluralCapped } from './text';

describe('pluralCapped', () => {
  it('groups thousands and stops at TMDB’s cap', () => {
    expect(pluralCapped(7240, 'series')).toBe('7,240 series');
    expect(pluralCapped(1, 'series')).toBe('1 series');
    expect(pluralCapped(20_001, 'series')).toBe('20,000+ series');
  });
});
