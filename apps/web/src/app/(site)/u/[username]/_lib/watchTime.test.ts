import { describe, expect, it } from 'vitest';

import { wholeHours } from '@/lib/stats/watchTime';

describe('wholeHours', () => {
  it('rounds the half hour up and less down', () => {
    expect(wholeHours(20_080)).toBe(335);
    expect(wholeHours(20_070)).toBe(335);
    expect(wholeHours(20_069)).toBe(334);
  });

  it('never goes below none', () => {
    expect(wholeHours(-30)).toBe(0);
  });
});
