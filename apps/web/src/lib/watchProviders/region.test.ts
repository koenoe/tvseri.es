import { describe, expect, it } from 'vitest';

import { hasMismatch, regionSourceLine } from './region';

describe('region copy', () => {
  it('says detected when the region is where the visitor is', () => {
    expect(regionSourceLine('GB', 'GB')).toBe(
      'Detected from your location · decides which services and release dates you see',
    );
  });

  it('says chosen when it differs or nothing was detected', () => {
    expect(regionSourceLine('GB', 'NL')).toMatch(/^Chosen by you · /);
    expect(regionSourceLine('GB', null)).toMatch(/^Chosen by you · /);
  });

  it('offers "Use …" only when a detected country differs', () => {
    expect(hasMismatch('GB', 'NL')).toBe(true);
    expect(hasMismatch('GB', 'GB')).toBe(false);
    expect(hasMismatch('GB', null)).toBe(false);
  });
});
