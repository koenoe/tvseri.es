import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import WeekChart from './WeekChart';

const VALUES = Array.from({ length: 53 }, (_, week) => week % 9);

/** The streak bracket's row: what the header's skeleton holds under the axis */
const BRACKET_ROW = /<div aria-hidden="true" class="relative h-9">/g;

describe('WeekChart', () => {
  it('holds the bracket’s row without a streak, so the header is the size of its skeleton', () => {
    const html = renderToStaticMarkup(
      <WeekChart bracket={null} values={VALUES} year={2025} />,
    );
    expect(html.match(BRACKET_ROW)).toHaveLength(1);
  });

  it('draws the bracket in that row', () => {
    const bracket = {
      label: '42 days in a row',
      labelAtEnd: false,
      left: 2,
      width: 12,
    };
    const html = renderToStaticMarkup(
      <WeekChart bracket={bracket} values={VALUES} year={2025} />,
    );
    expect(html.match(BRACKET_ROW)).toHaveLength(1);
    expect(html).toContain('42 days in a row');
  });
});
