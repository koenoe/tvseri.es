import { BINGE_WALL_KEYS } from '@tvseri.es/schemas';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { nightsPlan, paceOf } from './nights';

/** Seams: `paceOf` and `nightsPlan`, what the opened picture says and steps through */

describe('paceOf', () => {
  it('starts tonight at the whole of it, so it is done tonight', () => {
    expect(paceOf('tonight', 3)).toEqual({ max: 3, start: 3 });
    expect(paceOf('tonight', 11)).toEqual({ max: 11, start: 11 });
  });

  it('starts a weekend at what fits Friday to Sunday, two at least', () => {
    expect(paceOf('weekend', 8)).toEqual({ max: 6, start: 3 });
    expect(paceOf('weekend', 5)).toEqual({ max: 5, start: 2 });
    expect(paceOf('weekend', 24)).toEqual({ max: 8, start: 8 });
  });

  it('starts a month at two a night and a season at three', () => {
    expect(paceOf('month', 42)).toEqual({ max: 6, start: 2 });
    expect(paceOf('month', 63)).toEqual({ max: 6, start: 3 });
    expect(paceOf('season', 60)).toEqual({ max: 6, start: 3 });
  });

  it('property: the first pace finishes within the wall it is on, and stays in reach of the steps', () => {
    const LAST = { month: 30, season: 90, tonight: 1, weekend: 3 } as const;
    fc.assert(
      fc.property(
        fc.constantFrom(...BINGE_WALL_KEYS),
        fc.integer({ max: 400, min: 1 }),
        (key, episodes) => {
          const { max, start } = paceOf(key, episodes);
          expect(start).toBeGreaterThanOrEqual(1);
          expect(start).toBeLessThanOrEqual(max);
          expect(max).toBeLessThanOrEqual(episodes);
          expect(Math.ceil(episodes / start)).toBeLessThanOrEqual(LAST[key]);
        },
      ),
    );
  });
});

describe('nightsPlan', () => {
  const today = '2026-12-23';

  it('is done tonight when it takes one night', () => {
    expect(
      nightsPlan({ episodes: 3, minutes: 156, perNight: 3, today }),
    ).toEqual({
      done: 'Done in one night',
      finish: 'Tonight',
      finishDay: '2026-12-23',
      nightly: '2h 36m a night',
      nights: 1,
    });
  });

  it('counts tonight as the first night', () => {
    expect(
      nightsPlan({ episodes: 8, minutes: 474, perNight: 3, today }),
    ).toEqual({
      done: 'Done in 3 nights',
      finish: 'Fri Dec 25',
      finishDay: '2026-12-25',
      nightly: '2h 58m a night',
      nights: 3,
    });
  });

  it('names the year of a finish past this one', () => {
    expect(
      nightsPlan({ episodes: 60, minutes: 3600, perNight: 2, today }).finish,
    ).toBe('Thu Jan 21, 2027');
  });

  it('property: every episode is watched by the last night, and none is idle', () => {
    fc.assert(
      fc.property(
        fc.integer({ max: 400, min: 1 }),
        fc.integer({ max: 12, min: 1 }),
        (episodes, perNight) => {
          const { finishDay, nights } = nightsPlan({
            episodes,
            minutes: episodes * 40,
            perNight,
            today,
          });
          expect(nights * perNight).toBeGreaterThanOrEqual(episodes);
          expect((nights - 1) * perNight).toBeLessThan(episodes);
          expect((Date.parse(finishDay) - Date.parse(today)) / 86_400_000).toBe(
            nights - 1,
          );
        },
      ),
    );
  });
});
