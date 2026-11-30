// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import SortMenu from './SortMenu';

afterEach(cleanup);

describe('the sort menu from the keyboard', () => {
  it('opens on the sort in use, moves with the arrows, and Escape gives focus back to the pill', async () => {
    const user = userEvent.setup();
    render(<SortMenu onSort={vi.fn()} shelf="watchlist" sort="newest" />);
    const pill = screen.getByRole('button', { name: 'Sort: Newest added' });
    pill.focus();
    await user.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(
      screen.getByRole('menuitemradio', { name: 'Newest added' }),
    );
    await user.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(
      screen.getByRole('menuitemradio', { name: 'Oldest added' }),
    );
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(pill);
  });

  it('picks with Enter', async () => {
    const user = userEvent.setup();
    const onSort = vi.fn();
    render(<SortMenu onSort={onSort} shelf="watchlist" sort="newest" />);
    screen.getByRole('button', { name: 'Sort: Newest added' }).focus();
    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    expect(onSort).toHaveBeenCalledWith('oldest');
    expect(screen.queryByRole('menu')).toBeNull();
  });
});
