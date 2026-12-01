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

  it('gives screen readers the year by month', () => {
    const { getByRole } = render(heatmaps);
    const table = getByRole('table', { name: 'Episodes per month' });
    expect(table.querySelectorAll('tr')).toHaveLength(12);
    expect(table.textContent).toContain('January 2025');
  });
});
