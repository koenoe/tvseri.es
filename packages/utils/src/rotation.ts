import { DAY_MS } from './time/utc';

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

// FNV-1a: a small, stable string hash (the same everywhere, unlike Math.random)
const hash = (value: string) => {
  let result = 0x81_1c_9d_c5;
  for (const char of value) {
    result ^= char.codePointAt(0) ?? 0;
    result = Math.imul(result, 0x01_00_01_93) >>> 0;
  }
  return result;
};

/**
 * A date-pure rotation: the same day, count and salt always give the same
 * index, with no clock or randomness involved. Consecutive days never give
 * the same index (when count > 1) and every index comes up once per cycle.
 * The salt decides the step and the start, so two rotations (Home's picks,
 * Discover's Essentials...) with different salts don't move in lockstep.
 *
 * @param date `YYYY-MM-DD`
 */
export const rotationIndex = (
  date: string,
  count: number,
  salt: string,
): number => {
  if (count <= 1) {
    return 0;
  }
  const day = Math.floor(new Date(`${date}T00:00:00Z`).getTime() / DAY_MS);
  const seed = hash(salt);
  // A step coprime with count, so the walk visits every index
  let step = 1 + (seed % (count - 1));
  while (gcd(step, count) !== 1) {
    step += 1;
  }
  return (((day * step + (seed >>> 8)) % count) + count) % count;
};

/** The items from that day's index on, then the ones before it */
export const rotatedForDay = <T>(
  items: ReadonlyArray<T>,
  date: string,
  salt: string,
): T[] => {
  const start = rotationIndex(date, items.length, salt);
  return [...items.slice(start), ...items.slice(0, start)];
};
