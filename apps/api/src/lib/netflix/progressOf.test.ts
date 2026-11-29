import { describe, expect, it } from 'vitest';

import { progressOf } from './viewingActivity';

const video = (bookmark: number | null, runtime: number, credits?: number) => ({
  bookmarkPosition: bookmark === null ? null : { value: bookmark },
  creditsOffset: credits === undefined ? null : { value: credits },
  runtime: { value: runtime },
});

// Positions as Netflix gave them for a real history
describe('progressOf', () => {
  it('counts a position past the credits as finished', () => {
    expect(progressOf(video(2122, 2294, 2085))).toBe('finished');
  });

  it('counts 90% of the runtime as finished when there is no credits mark', () => {
    expect(progressOf(video(2340, 2600))).toBe('finished');
  });

  it('reads a title stopped partway as short of the end', () => {
    expect(progressOf(video(1218, 6430, 6188))).toBe('short');
    expect(progressOf(video(1, 6491, 5977))).toBe('short');
  });

  it('knows nothing of a title without a position or runtime', () => {
    expect(progressOf(video(null, 2600, 2400))).toBeNull();
    expect(progressOf(undefined)).toBeNull();
    expect(progressOf({ runtime: { value: 0 } })).toBeNull();
  });
});
