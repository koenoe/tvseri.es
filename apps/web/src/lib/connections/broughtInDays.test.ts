import type { AppBroughtIn } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import { broughtInDays } from './broughtInDays';

type Item = AppBroughtIn['items'][number];

const at = (iso: string) => Date.parse(iso);

const item = (when: string, title = 'The Bear'): Item => ({
  at: at(when),
  code: 'S01E03',
  episode: 3,
  poster: null,
  season: 1,
  seriesId: 136315,
  service: 'netflix',
  title,
});

/** Sunday Nov 15 2026, noon in London */
const NOW = at('2026-11-15T12:00:00Z');

const summary = (days: ReturnType<typeof broughtInDays>) =>
  days.map((day) => [day.label, day.rows.map((row) => row.time)]);

describe('broughtInDays', () => {
  it('heads the days Today, Yesterday, then the weekday and date', () => {
    const days = broughtInDays(
      [
        item('2026-11-15T11:00:00Z'),
        item('2026-11-15T08:10:00Z'),
        item('2026-11-14T22:10:00Z'),
        item('2026-11-13T21:15:00Z'),
        item('2026-11-11T20:30:00Z'),
      ],
      NOW,
      'Europe/London',
    );
    expect(summary(days)).toEqual([
      ['Today', ['11:00', '08:10']],
      ['Yesterday', ['22:10']],
      ['Fri Nov 13', ['21:15']],
      ['Wed Nov 11', ['20:30']],
    ]);
  });

  it('names the year of a day in another year', () => {
    const days = broughtInDays(
      [item('2025-12-31T20:00:00Z')],
      NOW,
      'Europe/London',
    );
    expect(days.map((day) => day.label)).toEqual(['Wed Dec 31, 2025']);
  });

  it('groups by the viewer’s own day, not the UTC day', () => {
    // 23:30 UTC on the 14th is 00:30 on the 15th in Amsterdam
    const days = broughtInDays(
      [item('2026-11-14T23:30:00Z')],
      NOW,
      'Europe/Amsterdam',
    );
    expect(summary(days)).toEqual([['Today', ['00:30']]]);
    expect(days[0]?.key).toBe('2026-11-15');
  });

  it('keeps the feed’s order inside a day and keeps every row', () => {
    const days = broughtInDays(
      [item('2026-11-15T11:00:00Z', 'A'), item('2026-11-15T09:00:00Z', 'B')],
      NOW,
      'UTC',
    );
    expect(days[0]?.rows.map((row) => row.title)).toEqual(['A', 'B']);
  });

  it('is empty for an empty feed', () => {
    expect(broughtInDays([], NOW, 'UTC')).toEqual([]);
  });
});
