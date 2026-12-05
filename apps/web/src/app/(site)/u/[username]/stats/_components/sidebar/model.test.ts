import { describe, expect, it } from 'vitest';

import { pillRow, visiblePills, yearLabel } from './model';

describe('yearLabel', () => {
  it('says "so far" for the year in progress only', () => {
    expect(yearLabel(2026, 'current')).toBe('2026 so far');
    expect(yearLabel(2025, 'finished')).toBe('2025');
  });
});

describe('visiblePills', () => {
  const years = [2026, 2025, 2024, 2023, 2022];

  it('shows the newest three with More when there are more', () => {
    expect(visiblePills(years, 2026, 3)).toEqual({
      more: true,
      years: [2026, 2025, 2024],
    });
  });

  it('keeps the page year in the row, in place of the last pill', () => {
    expect(visiblePills(years, 2022, 3)).toEqual({
      more: true,
      years: [2026, 2025, 2022],
    });
  });

  it('shows them all, still with More (the full list with counts)', () => {
    expect(visiblePills([2026, 2025, 2024], 2025, 3)).toEqual({
      more: true,
      years: [2026, 2025, 2024],
    });
  });

  it('has no More for a single year', () => {
    expect(visiblePills([2025], 2025, 3)).toEqual({
      more: false,
      years: [2025],
    });
  });

  it('ignores a page year that is not in the list', () => {
    expect(visiblePills(years, 2030, 3)).toEqual({
      more: true,
      years: [2026, 2025, 2024],
    });
  });
});

describe('pillRow', () => {
  const years = [2026, 2025, 2024, 2023, 2022];
  const wideOnly = (selected: number, list = years) =>
    pillRow(list, selected)
      .pills.filter((pill) => pill.wideOnly)
      .map((pill) => pill.year);

  it('draws the 390 row; a narrower phone drops the third pill', () => {
    expect(pillRow(years, 2026)).toEqual({
      more: true,
      pills: [
        { wideOnly: false, year: 2026 },
        { wideOnly: false, year: 2025 },
        { wideOnly: true, year: 2024 },
      ],
    });
  });

  it('never drops the page’s year, wherever it is', () => {
    for (const selected of years) {
      expect(wideOnly(selected)).toHaveLength(1);
      expect(wideOnly(selected)).not.toContain(selected);
    }
    expect(wideOnly(2024, [2026, 2025, 2024])).toEqual([2025]);
  });

  it('drops nothing with two years or fewer', () => {
    expect(wideOnly(2025, [2026, 2025])).toEqual([]);
    expect(pillRow([2025], 2025)).toEqual({
      more: false,
      pills: [{ wideOnly: false, year: 2025 }],
    });
  });
});
