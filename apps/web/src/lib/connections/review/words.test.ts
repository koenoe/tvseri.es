import { describe, expect, it } from 'vitest';

import {
  fixToast,
  markWatchedLabel,
  overflowLine,
  skipAllQuestion,
  skipLabel,
  skippedAllToast,
  skippedToast,
} from './words';

describe('the review list’s words', () => {
  it('says what didn’t fit in the list', () => {
    expect(overflowLine(1)).toBe('1 more wasn’t kept: the list was full');
    expect(overflowLine(1200)).toBe(
      '1,200 more weren’t kept: the list was full',
    );
  });

  it('toasts a fix by what it wrote, or asks for another pick', () => {
    expect(fixToast(3, 3, 'Top Boy (2019)')).toBe(
      'Marked 3 episodes of Top Boy (2019)',
    );
    expect(fixToast(0, 0, 'Wednesday S02E01')).toBe(
      'No episode of Wednesday S02E01 fits. Pick one from the list.',
    );
  });

  it('names Skip, Skip all and a suggestion’s buttons', () => {
    expect(skippedToast('Top Boy')).toBe('Skipped Top Boy');
    expect(skippedAllToast(1)).toBe('Skipped 1 entry');
    expect(skippedAllToast(12)).toBe('Skipped 12 entries');
    expect(skipAllQuestion('Not found')).toBe(
      'Skip every entry in Not found, the ones not shown yet too? They won’t come back.',
    );
    expect(markWatchedLabel('Severance · S02E02')).toBe(
      'Mark watched: Severance · S02E02',
    );
    expect(skipLabel('Severance · S02E02')).toBe('Skip: Severance · S02E02');
  });
});
