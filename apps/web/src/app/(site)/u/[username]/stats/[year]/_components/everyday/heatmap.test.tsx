// @vitest-environment jsdom
import { fireEvent, render } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import DayHeatmaps from './heatmap';

/** A busy year: every day watched, all five steps */
const COUNTS = Array.from({ length: 365 }, (_, day) => day % 6);

const heatmaps = <DayHeatmaps counts={COUNTS} username="lena" year={2025} />;

describe('DayHeatmaps', () => {
  it('draws every day once on the year and once on the months', () => {
    const html = renderToStaticMarkup(heatmaps);
    expect(html.match(/<use /g)).toHaveLength(365 * 2);
  });

  it('stays small: no per-day tooltip in the HTML (about 99 KB before)', () => {
    const html = renderToStaticMarkup(heatmaps);
    expect(html).not.toContain('<title');
    expect(html.length).toBeLessThan(45_000);
  });

  it('names a square when the pointer is on it', () => {
    const { container } = render(heatmaps);
    // Saturday 4 January: the fourth day, row 5 of the first week
    const square = container.querySelector('svg use[x="0"][y="70"]');
    expect(square).not.toBeNull();
    fireEvent.pointerOver(square as Element);
    expect(square?.querySelector('title')?.textContent).toBe(
      'Sat Jan 4 · 3 episodes',
    );
  });

  it('names a square by the counts it has now', () => {
    const { container, rerender } = render(heatmaps);
    const square = () => container.querySelector('svg use[x="0"][y="70"]');
    fireEvent.pointerOver(square() as Element);
    const more = COUNTS.map((count, day) => (day === 3 ? 4 : count));
    rerender(<DayHeatmaps counts={more} username="lena" year={2025} />);
    fireEvent.pointerOver(square() as Element);
    expect(square()?.querySelectorAll('title')).toHaveLength(1);
    expect(square()?.querySelector('title')?.textContent).toBe(
      'Sat Jan 4 · 4 episodes',
    );
  });

  // Drawn 103px each, three months ran into each other and past the card on
  // a phone (a 375 card has 279px for three); held at 103px, a tablet's card
  // left half of each column empty
  it('fits a phone’s months to their columns, up to a legible cap', () => {
    const { getByRole } = render(heatmaps);
    const january = getByRole('img', { name: 'Jan 2025' });
    // drawn 103 wide (13px squares), scaled by its viewBox
    expect(january.getAttribute('viewBox')).toMatch(/^0 0 103 /);
    expect(Array.from(january.classList)).toEqual(
      expect.arrayContaining(['w-full', 'max-w-[160px]', 'h-auto']),
    );
    // the year's drawing keeps its own size (its frame scrolls)
    const year = getByRole('img', {
      name: 'Episodes per day in 2025 for lena',
    });
    expect(year.classList).not.toContain('w-full');
  });

  // January 2025 spans five weeks, March six: both are drawn six tall, so
  // the rows of months keep one rhythm
  it('draws every month six weeks tall', () => {
    const { getByRole } = render(heatmaps);
    for (const name of ['Jan 2025', 'Mar 2025']) {
      expect(getByRole('img', { name }).getAttribute('viewBox')).toBe(
        '0 0 103 88',
      );
    }
  });

  it('gives screen readers the year by month', () => {
    const { getByRole } = render(heatmaps);
    const table = getByRole('table', { name: 'Episodes per month' });
    expect(table.querySelectorAll('tr')).toHaveLength(12);
    expect(table.textContent).toContain('January 2025');
  });
});
