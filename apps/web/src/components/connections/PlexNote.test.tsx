// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { GROUP_NOTE_CLASS } from '@/components/connections/layout';
import PlexNote from './PlexNote';

describe('the Media server heading’s note', () => {
  it('says only what Plex needs, after a small icon, in the extension line’s look', () => {
    const { container } = render(<PlexNote />);
    expect(screen.getByText('Needs Plex Pass')).toBeTruthy();
    expect(screen.queryByText(/Built in/)).toBeNull();
    const line = container.firstElementChild as HTMLElement;
    expect(line.className).toBe(GROUP_NOTE_CLASS);
    expect(line.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });
});
