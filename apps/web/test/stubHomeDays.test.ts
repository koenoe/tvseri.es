import { describe, expect, it } from 'vitest';

import { FIXTURE_TODAY } from '../e2e/fixtures/home/base.ts';
import { premieresOn } from '../e2e/fixtures/home/premieres.ts';

/** Every day from the fixtures' today on, for three years */
const daysFromToday = (() => {
  const start = Date.parse(`${FIXTURE_TODAY}T00:00:00Z`);
  return Array.from({ length: 3 * 366 }, (_, index) =>
    new Date(start + index * 864e5).toISOString().slice(0, 10),
  );
})();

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
