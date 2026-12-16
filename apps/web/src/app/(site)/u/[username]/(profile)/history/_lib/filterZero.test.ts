import { describe, expect, it } from 'vitest';

import { filterZero } from '@/lib/profile/filterZero';

const MARCH = '2025-03';

describe('filterZero: a month the picked source never touched (HS States 5)', () => {
  it('nothing without a source', () => {
    expect(
      filterZero({ first: null, from: null, month: MARCH, newer: null }),
    ).toBeNull();
  });

  it('nothing when the jumped month has some, or Newer has loaded above it', () => {
    expect(
      filterZero({ first: MARCH, from: 'plex', month: MARCH, newer: null }),
    ).toBeNull();
    expect(
      filterZero({ first: '2025-04', from: 'plex', month: MARCH, newer: null }),
    ).toBeNull();
  });

  it('a jumped month with none: its title, and the older month the diary goes on to', () => {
    expect(
      filterZero({ first: '2025-02', from: 'plex', month: MARCH, newer: null }),
    ).toEqual({
      month: { key: MARCH, title: 'March 2025' },
      next: { key: '2025-02', title: 'February 2025' },
    });
  });

  it('none older: the nearest newer month', () => {
    expect(
      filterZero({
        first: null,
        from: 'plex',
        month: MARCH,
        newer: Date.UTC(2025, 4, 3, 21),
        timeZone: 'Europe/London',
      }),
    ).toEqual({
      month: { key: MARCH, title: 'March 2025' },
      next: { key: '2025-05', title: 'May 2025' },
    });
  });

  it('a source with nothing at all, from the newest', () => {
    expect(
      filterZero({ first: null, from: 'csv', month: null, newer: null }),
    ).toEqual({ month: null, next: null });
    expect(
      filterZero({ first: '2026-11', from: 'csv', month: null, newer: null }),
    ).toBeNull();
  });
});
