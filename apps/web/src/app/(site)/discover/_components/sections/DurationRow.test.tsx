// @vitest-environment jsdom

import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

// the failed card's Try again refreshes through the router
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

import DurationRow, { DurationFailed } from './DurationRow';

const door = (name: string) => <a href={`/${name}`}>{name}</a>;

describe('Duration’s row', () => {
  it('sets the ended series apart, past a hairline, after the four lengths', () => {
    const { container } = render(
      <DurationRow
        cells={[
          { bucket: 'under-6-hours', tile: door('under') },
          { bucket: 'one-weekend', tile: door('weekend') },
          { bucket: 'complete-stories', tile: door('complete') },
        ]}
      />,
    );
    const items = [...container.querySelectorAll('ul > li')];
    expect(items.map((item) => item.textContent)).toEqual([
      'Under 6 hunder',
      '6–10 hweekend',
      '',
      'Ended, any lengthcomplete',
    ]);
    expect(items[2]?.getAttribute('aria-hidden')).toBe('true');
  });

  it('without its tiles: one card saying so over the doors’ places, nothing else lost', () => {
    render(<DurationFailed />);
    expect(screen.getByText('Duration didn’t load.')).toBeTruthy();
    expect(screen.queryAllByRole('link')).toHaveLength(0);
  });
});
