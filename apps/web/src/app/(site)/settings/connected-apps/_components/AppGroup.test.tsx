// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import AppGroup from './AppGroup';

describe('a group of connected apps', () => {
  it('is a region named by its heading, under the page’s title, with how these connect beside it', () => {
    render(
      <AppGroup note="Built in · Needs Plex Pass" title="Media server">
        <div>Plex card</div>
      </AppGroup>,
    );
    const group = screen.getByRole('region', { name: 'Media server' });
    // the page's title is the h2 beside the sidebar: a group is an h3
    expect(
      within(group).getByRole('heading', { level: 3, name: 'Media server' }),
    ).toBeTruthy();
    expect(within(group).getByText('Built in · Needs Plex Pass')).toBeTruthy();
    expect(within(group).getByText('Plex card')).toBeTruthy();
  });
});
