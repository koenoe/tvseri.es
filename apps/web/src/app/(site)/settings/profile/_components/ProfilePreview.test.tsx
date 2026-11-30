// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import ProfilePreview from './ProfilePreview';

const DATA = {
  episodes: '820 episodes, 31 finished',
  logos: [],
  member: 'Member since Mar 2024',
  people: null,
};

describe('ProfilePreview', () => {
  // At 360 a long handle ran out of the card: the column kept the sidebar's 300px
  it('narrows its column to a small phone’s card, and the handle fits the column it has', () => {
    render(<ProfilePreview data={DATA} username="marathonwatcher-2026" />);
    const column = screen.getByText('marathonwatcher-2026').closest('section');
    expect(column?.className).toContain('max-w-full');
    expect(column?.className).toContain('@container');
  });
});
