// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PHONE } from '@/lib/media/breakpoints';

import WeekTickets from './WeekTickets';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const tickets = (count: number) =>
  Array.from({ length: count }, (_, index) => (
    <a href={`/${index + 1}/show`} key={index + 1}>
      Ticket {index + 1}
    </a>
  ));

const shown = () => screen.getAllByRole('link').map((link) => link.textContent);

/** The viewport answers `query` (a phone, or not) */
const viewport = (phone: boolean) =>
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      addEventListener: () => undefined,
      matches: phone && query === PHONE,
      removeEventListener: () => undefined,
    })),
  );

describe('WeekTickets', () => {
  it('on a phone draws three and folds the rest in behind “N more this week”', () => {
    viewport(true);
    render(<WeekTickets railId="this-week-rail" tickets={tickets(5)} />);
    expect(shown()).toEqual(['Ticket 1', 'Ticket 2', 'Ticket 3']);
    const more = screen.getByRole('button', { name: '2 more this week' });
    expect(more.getAttribute('aria-expanded')).toBe('false');
    expect(more.getAttribute('aria-controls')).toBe('this-week-rail');

    fireEvent.click(more);
    expect(shown()).toHaveLength(5);
    expect(more.getAttribute('aria-expanded')).toBe('true');
    // the rows it opens fold in as the profile's lanes and History's years do
    const opened = screen.getAllByRole('listitem')[3];
    expect(opened?.getAttribute('style')).toContain('opacity');
  });

  it('wider than a phone (and before hydration) draws every ticket in the rail', () => {
    viewport(false);
    render(<WeekTickets railId="this-week-rail" tickets={tickets(5)} />);
    expect(shown()).toHaveLength(5);
    // until the script knows the width, a phone's CSS keeps the rest folded
    const folded = screen
      .getAllByRole('listitem')
      .filter((item) => item.className.includes('max-md:hidden'));
    expect(folded).toHaveLength(2);
  });

  it('has no fold with three or fewer', () => {
    viewport(true);
    render(<WeekTickets railId="this-week-rail" tickets={tickets(3)} />);
    expect(shown()).toHaveLength(3);
    expect(screen.queryByRole('button')).toBeNull();
  });
});
