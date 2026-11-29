import { describe, expect, it } from 'vitest';

import {
  featureKindOfDay,
  toyKindOfDay,
} from '../../../packages/utils/src/rotation.ts';
import { FIXTURE_TODAY } from '../e2e/fixtures/home/base.ts';
import { HOME_ROUTES } from '../e2e/fixtures/home/index.ts';
import { premieresOn } from '../e2e/fixtures/home/premieres.ts';

const LONG_TITLE = 'Law & Order: Special Victims Unit';

const ask = (path: '/home/feature' | '/home/toy', date: string) => {
  const route = HOME_ROUTES[path];
  if (!route) {
    throw new Error(`no route ${path}`);
  }
  const url = new URL(`http://stub${path}?date=${date}`);
  return route(url, {}, undefined).body as Readonly<{
    feature?: Readonly<{ kind: string }>;
    toy?: Readonly<{ kind: string }>;
  }>;
};

const hasLongTitles = (body: unknown) =>
  JSON.stringify(body).includes(LONG_TITLE);

/** Every day from the fixtures' today on, for three years */
const daysFromToday = (() => {
  const start = Date.parse(`${FIXTURE_TODAY}T00:00:00Z`);
  return Array.from({ length: 3 * 366 }, (_, index) =>
    new Date(start + index * 864e5).toISOString().slice(0, 10),
  );
})();

describe("the stub's Home moments", () => {
  // `/` asks for the real clock's day: a switch on a future date breaks
  // every e2e run from that day on
  it('draw the rotation with the sample titles on any day the clock can reach', () => {
    for (const date of daysFromToday) {
      const { feature } = ask('/home/feature', date);
      const { toy } = ask('/home/toy', date);
      expect(feature?.kind, date).toBe(featureKindOfDay(date));
      expect(hasLongTitles(feature), date).toBe(false);
      expect(hasLongTitles(toy), date).toBe(false);
    }
  });

  it("draw the long titles on home-overflow's past days", () => {
    // Wed 4 Nov 2026: Did you know and Where are they set?
    expect(featureKindOfDay('2026-11-04')).toBe('did-you-know');
    expect(toyKindOfDay('2026-11-04')).toBe('where-set');
    expect(hasLongTitles(ask('/home/feature', '2026-11-04'))).toBe(true);
    expect(hasLongTitles(ask('/home/toy', '2026-11-04'))).toBe(true);
    // Fri 6 Nov 2026: One season in stills
    expect(featureKindOfDay('2026-11-06')).toBe('stills');
    expect(hasLongTitles(ask('/home/feature', '2026-11-06'))).toBe(true);
  });

  it('take no day without a date as a long-title day', () => {
    expect(hasLongTitles(ask('/home/feature', ''))).toBe(false);
  });
});

describe("the stub's Premieres", () => {
  /** Each premiere's days away from `day`, as Home counts them */
  const daysAway = (day: string) =>
    premieresOn(day).items.map(
      (item) => (Date.parse(item.date) - Date.parse(day)) / 864e5,
    );

  it('draw the whole row on any day the clock can reach, as on the fixtures’ today', () => {
    const today = daysAway(FIXTURE_TODAY);
    for (const date of daysFromToday) {
      expect(premieresOn(date).date, date).toBe(date);
      expect(daysAway(date), date).toEqual(today);
    }
  });
});
