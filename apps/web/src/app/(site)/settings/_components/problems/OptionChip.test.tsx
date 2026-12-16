// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import OptionChip from './OptionChip';

afterEach(cleanup);

describe('OptionChip', () => {
  it('is one of a group of options, none chosen yet, and picks its value', () => {
    const onPick = vi.fn();
    render(
      <OptionChip onPick={onPick} value={7}>
        Top Boy (2019)
      </OptionChip>,
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Top Boy (2019)', pressed: false }),
    );
    expect(onPick).toHaveBeenCalledWith(7);
  });
});
