import { describe, expect, it } from 'vitest';

import { rotatedForDay, rotationIndex } from './rotation';
import { addDaysUtc } from './time/utc';

const days = (from: string, count: number) =>
  Array.from({ length: count }, (_, i) => addDaysUtc(from, i));

describe('rotatedForDay', () => {
  it('starts at the day’s index and keeps every item, in order', () => {
    const items = ['a', 'b', 'c', 'd', 'e'];
    const start = rotationIndex('2026-11-12', items.length, 'salt');
    const rotated = rotatedForDay(items, '2026-11-12', 'salt');
    expect(rotated[0]).toBe(items[start]);
    expect(`${rotated.join('')}${rotated.join('')}`).toContain('abcde');
    expect(rotatedForDay([], '2026-11-12', 'salt')).toEqual([]);
  });
});

describe('rotationIndex', () => {
  it('is always 0 for a single choice', () => {
    expect(rotationIndex('2026-11-12', 1, 'x')).toBe(0);
  });

  it('never repeats on consecutive days and visits every index each cycle', () => {
    const picks = days('2026-01-01', 400).map((d) =>
      rotationIndex(d, 4, 'stills'),
    );

    for (let i = 1; i < picks.length; i++) {
      expect(picks[i]).not.toBe(picks[i - 1]);
    }
    expect(new Set(picks.slice(0, 4))).toEqual(new Set([0, 1, 2, 3]));
  });

  it('differs between salts', () => {
    const a = days('2026-11-01', 14).map((d) => rotationIndex(d, 5, 'home'));
    const b = days('2026-11-01', 14).map((d) =>
      rotationIndex(d, 5, 'essentials'),
    );

    expect(a).not.toEqual(b);
  });
});
