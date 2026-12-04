import { describe, expect, it } from 'vitest';

import { formatGrouped, plural, pluralNoun } from './count';

describe('formatGrouped', () => {
  it('groups thousands with a comma', () => {
    expect(formatGrouped(10_927)).toBe('10,927');
    expect(formatGrouped(999)).toBe('999');
  });
});

describe('plural', () => {
  it('says one or many', () => {
    expect(plural(1, 'episode')).toBe('1 episode');
    expect(plural(62, 'episode')).toBe('62 episodes');
    expect(plural(2, 'child', 'children')).toBe('2 children');
  });

  it('groups a large count', () => {
    expect(plural(4812, 'episode')).toBe('4,812 episodes');
  });

  it('says "series" for one and for many, never "serieses"', () => {
    expect(plural(1, 'series')).toBe('1 series');
    expect(plural(2, 'series')).toBe('2 series');
    expect(plural(0, 'series')).toBe('0 series');
    expect(plural(1204, 'crime series')).toBe('1,204 crime series');
  });
});

describe('pluralNoun', () => {
  it('says the noun alone, one or many', () => {
    expect(pluralNoun(1, 'follower')).toBe('follower');
    expect(pluralNoun(0, 'follower')).toBe('followers');
    expect(pluralNoun(2, 'entry', 'entries')).toBe('entries');
    expect(pluralNoun(7, 'series')).toBe('series');
  });
});
