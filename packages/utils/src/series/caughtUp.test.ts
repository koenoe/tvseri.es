import { describe, expect, it } from 'vitest';

import { caughtUpState } from './caughtUp';

describe('caughtUpState', () => {
  it('is Finished only once the series is over', () => {
    expect(caughtUpState({ over: true })).toBe('finished');
  });

  it('is Up to date while more is coming, renewal announced or not', () => {
    expect(caughtUpState({ over: false })).toBe('up-to-date');
  });
});
