// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import WatchesOn from './WatchesOn';

afterEach(cleanup);

it('a visitor of someone with no services sees nothing', () => {
  const { container } = render(<WatchesOn isOwner={false} providers={[]} />);
  expect(container.firstElementChild).toBeNull();
});

it('where the row streams in over its ghost, its empty 22px stays for a visitor', () => {
  const { container } = render(
    <WatchesOn emptyForVisitor="space" isOwner={false} providers={[]} />,
  );
  expect(screen.queryByText('Watches on')).toBeNull();
  const row = container.firstElementChild;
  expect(row?.getAttribute('aria-hidden')).toBe('true');
  expect(row?.className).toContain('h-[22px]');
});

it('the owner with no services sees Not set and a way to add them', () => {
  render(<WatchesOn isOwner providers={[]} />);
  expect(screen.getByText('Not set')).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Add services' })).toBeTruthy();
});
