import { describe, expect, it } from 'vitest';

import { finishedShare, reachedCredits } from './plays';

describe('reachedCredits: one finished rule for every service', () => {
  it('counts a play from 90% of its runtime on', () => {
    // A 22-minute episode
    expect(reachedCredits({ position: 1188, runtime: 1320 })).toBe(true);
    expect(reachedCredits({ position: 1187, runtime: 1320 })).toBe(false);
    // An hour-long one
    expect(reachedCredits({ position: 3240, runtime: 3600 })).toBe(true);
    expect(reachedCredits({ position: 3239, runtime: 3600 })).toBe(false);
  });

  it('never counts a short episode for being within 300 s of its end', () => {
    // 77% in, 300 s left
    expect(reachedCredits({ position: 1020, runtime: 1320 })).toBe(false);
  });

  it('counts a long film stopped 300 s before its end', () => {
    expect(reachedCredits({ position: 6900, runtime: 7200 })).toBe(true);
  });

  it('knows nothing without a runtime', () => {
    expect(reachedCredits({ position: 1200, runtime: 0 })).toBe(false);
  });
});

describe('finishedShare: the same rule for a service that gives a share', () => {
  it('counts from 0.9 on', () => {
    expect(finishedShare(0.9)).toBe(true);
    expect(finishedShare(0.899)).toBe(false);
    expect(finishedShare(1)).toBe(true);
  });
});
