import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { formatDuration, formatDurationWords } from './formatDuration';

const RUNS = { numRuns: 300, seed: 20261130 } as const;

const minutes = fc.oneof(
  fc.integer({ max: 100_000, min: -100 }),
  fc.double({ max: 100_000, min: -100, noNaN: true }),
);

/** "3h 10m" → 190 */
const readShort = (text: string) => {
  const match = /^(?:(\d+)h)?(?: ?(\d+)m)?$/.exec(text);
  expect(match).not.toBeNull();
  return Number(match?.[1] ?? 0) * 60 + Number(match?.[2] ?? 0);
};

/** "3 hours 10 minutes" → 190 */
const readWords = (text: string) => {
  const hours = /([\d,]+) hours?/.exec(text)?.[1] ?? '0';
  const rest = /([\d,]+) minutes?/.exec(text)?.[1] ?? '0';
  return (
    Number(hours.replaceAll(',', '')) * 60 + Number(rest.replaceAll(',', ''))
  );
};

describe('formatDuration', () => {
  it('writes the whole minutes, never negative, never "0m" after hours', () => {
    fc.assert(
      fc.property(minutes, (value) => {
        const text = formatDuration(value);
        expect(readShort(text)).toBe(Math.max(0, Math.round(value)));
        expect(text).not.toMatch(/h 0m$/);
      }),
      RUNS,
    );
  });

  it('says the same span in words, never an empty label, 1 in the singular', () => {
    fc.assert(
      fc.property(minutes, (value) => {
        const words = formatDurationWords(value);
        expect(words).toMatch(/^(?:[\d,]+ hours?)?(?: ?[\d,]+ minutes?)?$/);
        expect(words).not.toBe('');
        expect(words).not.toMatch(/(?:^|[^\d,])1 (?:hours|minutes)/);
        expect(readWords(words)).toBe(readShort(formatDuration(value)));
      }),
      RUNS,
    );
  });
});
