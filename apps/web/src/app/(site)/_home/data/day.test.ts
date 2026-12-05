import { todayUtc } from '@tvseri.es/utils';
import { describe, expect, it } from 'vitest';
import { apiDate, isInApiWindow } from './day';

describe('the API window (the dev preview of other days)', () => {
  const today = '2026-11-13';

  it('answers yesterday, today and tomorrow (UTC) only', () => {
    expect(isInApiWindow('2026-11-12', today)).toBe(true);
    expect(isInApiWindow('2026-11-13', today)).toBe(true);
    expect(isInApiWindow('2026-11-14', today)).toBe(true);
    expect(isInApiWindow('2026-11-15', today)).toBe(false);
    expect(isInApiWindow('2026-11-11', today)).toBe(false);
  });

  it('sends the day itself whenever the API can answer for it', () => {
    expect(apiDate(todayUtc())).toBe(todayUtc());
  });
});
