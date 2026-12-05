// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import WatchingFilterChips from './WatchingFilterChips';

afterEach(cleanup);

const COUNTS = { all: 12, snoozed: 2, waiting: 3 };

const chip = (name: RegExp) => screen.getByRole('button', { name });

describe('WatchingFilterChips', () => {
  it('names each chip with its count, All pressed without a filter', () => {
    render(
      <WatchingFilterChips active={null} counts={COUNTS} onFilter={vi.fn()} />,
    );
    expect(
      screen.getByRole('group', { name: 'Filter Watching' }).textContent,
    ).toBe('All12Waiting to binge3Snoozed2');
    expect(chip(/^All/).getAttribute('aria-pressed')).toBe('true');
    expect(chip(/^Snoozed/).getAttribute('aria-pressed')).toBe('false');
  });

  it('picks a filter, and back to All when pressed again', () => {
    const onFilter = vi.fn();
    const { rerender } = render(
      <WatchingFilterChips active={null} counts={COUNTS} onFilter={onFilter} />,
    );
    fireEvent.click(chip(/^Waiting to binge/));
    expect(onFilter).toHaveBeenLastCalledWith('waiting');
    rerender(
      <WatchingFilterChips
        active="waiting"
        counts={COUNTS}
        onFilter={onFilter}
      />,
    );
    fireEvent.click(chip(/^Waiting to binge/));
    expect(onFilter).toHaveBeenLastCalledWith(null);
    fireEvent.click(chip(/^All/));
    expect(onFilter).toHaveBeenLastCalledWith(null);
  });

  it('draws nothing without counts or with neither filter', () => {
    const { container, rerender } = render(
      <WatchingFilterChips
        active={null}
        counts={undefined}
        onFilter={vi.fn()}
      />,
    );
    expect(container.innerHTML).toBe('');
    rerender(
      <WatchingFilterChips
        active={null}
        counts={{ all: 4, snoozed: 0, waiting: 0 }}
        onFilter={vi.fn()}
      />,
    );
    expect(container.innerHTML).toBe('');
  });
});
