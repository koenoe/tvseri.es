import { describe, expect, it } from 'vitest';

import { seriesCalendar } from './calendar';

describe('the stored watch calendar', () => {
  it('a show with nothing regular watched contributes nothing (an empty item)', () => {
    const special = {
      seasonNumber: 0,
      seriesId: 1,
      watchedAt: Date.UTC(2025, 0, 1),
    };
    expect(seriesCalendar([special], 'UTC')).toEqual({ f: null, m: {}, u: 0 });
    expect(seriesCalendar([], 'UTC')).toEqual({ f: null, m: {}, u: 0 });
  });
});
