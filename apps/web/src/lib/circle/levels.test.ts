import { describe, expect, it } from 'vitest';

import { levelLabel, levelLine } from './levels';

describe('levelLabel', () => {
  it('names the six levels, and none under 5 shared shows', () => {
    expect(levelLabel('very-high')).toBe('Very high');
    expect(levelLabel('very-low')).toBe('Very low');
    expect(levelLabel(null)).toBeNull();
  });
});

describe('levelLine', () => {
  it('is the level word and match, or No level yet', () => {
    expect(levelLine('super')).toBe('Super match');
    expect(levelLine('very-high')).toBe('Very high match');
    expect(levelLine('very-low')).toBe('Very low match');
    expect(levelLine(null)).toBe('No level yet');
  });
});
