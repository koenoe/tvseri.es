import { afterEach, describe, expect, it, vi } from 'vitest';

import { pinTestClock, TEST_CLOCK_START } from './pinTestClock';

const RealDate = Date;

afterEach(() => {
  globalThis.Date = RealDate;
  vi.useRealTimers();
});

describe('pinTestClock', () => {
  it('starts the clock at the pinned instant and lets it run', async () => {
    pinTestClock(new Date(TEST_CLOCK_START).toISOString());
    const first = Date.now();
    expect(first - TEST_CLOCK_START).toBeLessThan(1000);
    expect(new Date().getUTCFullYear()).toBe(2028);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(Date.now()).toBeGreaterThan(first);
  });

  it('keeps Date working: instances, statics and the string call', () => {
    pinTestClock('2030-06-15T10:00:00Z');
    expect(new Date('2020-01-01T00:00:00Z').toISOString()).toBe(
      '2020-01-01T00:00:00.000Z',
    );
    expect(new Date() instanceof RealDate).toBe(true);
    expect(Date.UTC(2020, 0, 1)).toBe(RealDate.UTC(2020, 0, 1));
    expect(Date.parse('2020-01-01T00:00:00Z')).toBe(1577836800000);
    expect(Date()).toContain('2030');
  });

  it('starts at the instant TEST_CLOCK names, and leaves the clock alone on real', () => {
    pinTestClock('2031-03-01T00:00:00Z');
    expect(new Date().getUTCFullYear()).toBe(2031);
    globalThis.Date = RealDate;
    pinTestClock('real');
    expect(Date).toBe(RealDate);
  });

  it('refuses an instant it cannot read', () => {
    expect(() => pinTestClock('tomorrow-ish')).toThrow(/not an instant/);
  });

  it('is replaced by the fake timers of a test that sets its own clock', () => {
    pinTestClock(new Date(TEST_CLOCK_START).toISOString());
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.UTC(2026, 11, 4, 9));
    expect(Date.now()).toBe(Date.UTC(2026, 11, 4, 9));
    vi.useRealTimers();
    expect(Date.now() - TEST_CLOCK_START).toBeLessThan(5000);
  });
});
