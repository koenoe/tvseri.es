// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import AgeBadge from './AgeBadge';

afterEach(cleanup);

describe('AgeBadge', () => {
  it('reads "Rated 15" and draws "15"', () => {
    render(<AgeBadge rating="15" />);
    const badge = screen.getByTitle('Rated 15');
    expect(badge.textContent).toBe('Rated 15');
  });

  // The signed-off look: the row's colour, dimmed, with a white/60 edge
  it('draws the meta line’s colour at 60% inside a white/60 edge', () => {
    render(<AgeBadge rating="15" />);
    const classes = screen.getByTitle('Rated 15').className.split(' ');
    expect(classes).toEqual(
      expect.arrayContaining(['opacity-60', 'border-white/60', 'text-caption']),
    );
    expect(classes.some((name) => /^text-white/.test(name))).toBe(false);
  });
});
