import { describe, expect, it } from 'vitest';

import { createPacer, pauseMs } from './pace';

describe('pauseMs', () => {
  it('stays between its least and the spread above it', () => {
    expect(pauseMs(1500, 2500, () => 0)).toBe(1500);
    expect(pauseMs(1500, 2500, () => 0.999_999)).toBe(3999);
    expect(pauseMs(250, 500, () => 0.5)).toBe(500);
  });
});

describe('createPacer', () => {
  it('lets the first request go, then waits out what is left of a pause', async () => {
    let clock = 0;
    const waits: number[] = [];
    const pace = createPacer(
      async (ms) => {
        waits.push(ms);
        clock += ms;
      },
      () => clock,
      () => 2000,
    );
    await pace();
    clock += 500;
    await pace();
    clock += 3000; // the loop's own pause, longer than the pacer's
    await pace();
    expect(waits).toEqual([1500]);
  });
});
