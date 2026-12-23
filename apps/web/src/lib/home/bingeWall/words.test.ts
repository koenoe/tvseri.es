import { BINGE_WALL_KEYS } from '@tvseri.es/schemas';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  coversLabel,
  pickLabel,
  pickLength,
  wallHeading,
  wallName,
  wallShortName,
} from './words';

/** Seams: the wall's words, which the app ports from `contract/rules/binge-wall/` */

const DECEMBER = { country: 'GB', day: '2026-12-23' };

describe('the walls’ names', () => {
  it('names each by when it would be watched', () => {
    expect(BINGE_WALL_KEYS.map((key) => wallName(key, DECEMBER))).toEqual([
      'Tonight',
      'This weekend',
      'This month',
      'This winter',
    ]);
    expect(BINGE_WALL_KEYS.map((key) => wallShortName(key, DECEMBER))).toEqual([
      'Tonight',
      'Weekend',
      'Month',
      'Winter',
    ]);
    expect(BINGE_WALL_KEYS.map((key) => wallHeading(key, DECEMBER))).toEqual([
      'What to binge tonight',
      'What to binge this weekend',
      'What to binge this month',
      'What to binge this winter',
    ]);
  });

  it('follows the seasons where the viewer is', () => {
    const season = (day: string, country: string | null) =>
      wallShortName('season', { country, day });
    expect(season('2026-03-01', 'NL')).toBe('Spring');
    expect(season('2026-06-30', 'US')).toBe('Summer');
    expect(season('2026-11-30', null)).toBe('Autumn');
    expect(season('2026-12-01', 'AU')).toBe('Summer');
    expect(season('2026-03-01', 'NZ')).toBe('Autumn');
    expect(season('2026-07-15', 'ZA')).toBe('Winter');
    expect(season('2026-09-01', 'AR')).toBe('Spring');
  });

  it('property: the two halves of the world are always half a year apart', () => {
    const OPPOSITE: Readonly<Record<string, string>> = {
      Autumn: 'Spring',
      Spring: 'Autumn',
      Summer: 'Winter',
      Winter: 'Summer',
    };
    fc.assert(
      fc.property(
        fc.date({
          max: new Date('2040-12-31T00:00:00Z'),
          min: new Date('2020-01-01T00:00:00Z'),
          noInvalidDate: true,
        }),
        (date) => {
          const day = date.toISOString().slice(0, 10);
          const north = wallShortName('season', { country: 'GB', day });
          expect(wallShortName('season', { country: 'AU', day })).toBe(
            OPPOSITE[north],
          );
        },
      ),
    );
  });
});

describe('a picture’s words', () => {
  it('says what its hours cover', () => {
    expect(coversLabel({ kind: 'season', season: 1 })).toBe('Season 1');
    expect(coversLabel({ kind: 'rest', season: 3 })).toBe('Rest of season 3');
    expect(coversLabel({ kind: 'series', seasons: 6 })).toBe('6 seasons');
  });

  it('keeps the minutes under ten hours, then whole hours', () => {
    expect(pickLength(156)).toBe('2h 36m');
    expect(pickLength(474)).toBe('7h 54m');
    expect(pickLength(599)).toBe('9h 59m');
    expect(pickLength(600)).toBe('10h');
    expect(pickLength(2847)).toBe('47h');
  });

  it('is spoken whole: the series, what it covers, how long, and that it is saved', () => {
    const pick = {
      covers: { kind: 'series', seasons: 5 } as const,
      minutes: 3600,
      own: null,
    };
    expect(pickLabel('The Wire', pick)).toBe('The Wire, 5 seasons, 60 hours');
    expect(pickLabel('The Wire', { ...pick, own: 'watchlist' })).toBe(
      'The Wire, 5 seasons, 60 hours, on your watchlist',
    );
  });
});
