// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import ServicesSkeleton from './ServicesSkeleton';

describe('ServicesSkeleton', () => {
  it('is one loading line to a screen reader, and how it works', () => {
    render(<ServicesSkeleton />);
    expect(screen.getAllByRole('status')).toHaveLength(1);
    expect(screen.getByRole('status').textContent).toBe('Loading your apps');
    // Known before anything is read, so it's there to press
    expect(screen.getByText('How it works')).toBeTruthy();
    expect(screen.queryAllByRole('heading')).toEqual([]);
  });

  it('names no service: which are connected isn’t known', () => {
    const { container } = render(<ServicesSkeleton />);
    expect(container.textContent).not.toMatch(/Netflix|Plex|Disney/);
    expect(container.querySelector('img')).toBeNull();
  });
});
