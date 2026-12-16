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

  // `opacity-60` inside a white/60 row made it 36% white: under 4.5:1
  it('is white/60 once, never dimmed again', () => {
    render(<AgeBadge rating="15" />);
    const classes = screen.getByTitle('Rated 15').className.split(' ');
    expect(classes).toContain('text-white/60');
    expect(classes.some((name) => name.startsWith('opacity-'))).toBe(false);
  });
});
