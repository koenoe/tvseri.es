// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import PlexNote from './PlexNote';

describe('the Media server heading’s note', () => {
  it('says only what Plex needs, on one line', () => {
    render(<PlexNote />);
    const badge = screen.getByText('Needs Plex Pass');
    expect(badge.className).toContain('whitespace-nowrap');
    expect(screen.queryByText(/Built in/)).toBeNull();
  });
});
