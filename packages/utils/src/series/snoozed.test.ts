import { describe, expect, it } from 'vitest';

import { isSnoozed, SNOOZE_MS } from './snoozed';

const NOW = Date.UTC(2026, 11, 4);

describe('isSnoozed', () => {
  it('is a snooze until the moment it runs out', () => {
    const prefs = { paused: 'snooze', snoozedUntil: NOW + 1 };
    expect(isSnoozed(prefs, NOW)).toBe(true);
    expect(isSnoozed({ ...prefs, snoozedUntil: NOW }, NOW)).toBe(false);
    expect(isSnoozed({ ...prefs, snoozedUntil: NOW - 1 }, NOW)).toBe(false);
  });

  it('is never a snooze without its end, or with another answer', () => {
    expect(isSnoozed({ paused: 'snooze', snoozedUntil: null }, NOW)).toBe(
      false,
    );
    expect(isSnoozed({ paused: 'snooze' }, NOW)).toBe(false);
    // an end left behind by an earlier snooze
    expect(isSnoozed({ paused: 'stop', snoozedUntil: NOW + 1 }, NOW)).toBe(
      false,
    );
    expect(isSnoozed({ paused: 'keep', snoozedUntil: NOW + 1 }, NOW)).toBe(
      false,
    );
    expect(isSnoozed({ paused: null }, NOW)).toBe(false);
    expect(isSnoozed(undefined, NOW)).toBe(false);
  });

  it('lasts 90 days', () => {
    expect(SNOOZE_MS).toBe(90 * 24 * 60 * 60 * 1000);
  });
});
