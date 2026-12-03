// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import NextSeason from './NextSeason';

const REASON = 'Low confidence · seasons 16–28 months apart';

/**
 * At 390px the reason wraps: the meter was centred on the whole block, so it
 * floated between the lines, and the second line had the value's body
 * line-height, so it read as a paragraph of its own
 */
describe('the Next season confidence line', () => {
  const renderLow = () =>
    render(
      <NextSeason
        outlook={{
          estimate: {
            basis: { count: 2, kind: 'gaps', max: 28, min: 16 },
            centre: '2027-06',
            confidence: 'low',
            late: false,
            window: { from: '2027-01', to: '2027-12' },
          },
          season: 4,
        }}
      />,
    );

  it('is a step smaller than the value, at the meta size', () => {
    renderLow();
    const line = screen.getByText(REASON).parentElement as HTMLElement;
    expect(line.className).toContain('text-meta');
    expect(line.className).not.toContain('text-body');
  });

  it('centres the meter on the first line and hangs a wrapped line under the words', () => {
    renderLow();
    const words = screen.getByText(REASON);
    const line = words.parentElement as HTMLElement;
    expect(line.className).toContain('items-start');
    // the meter is the row's other item, in a box one line tall
    const meterBox = line.firstElementChild as HTMLElement;
    expect(meterBox).not.toBe(words);
    expect(meterBox.className).toContain('h-[1lh]');
    expect(meterBox.className).toContain('items-center');
    expect(meterBox.className).toContain('shrink-0');
  });
});
