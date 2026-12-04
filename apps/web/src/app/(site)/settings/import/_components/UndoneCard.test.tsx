// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react';
import { Activity } from 'react';
import { describe, expect, it, vi } from 'vitest';

import UndoneCard from './UndoneCard';

describe('UndoneCard', () => {
  it('takes the focus to Start again when the Undo it replaces goes', () => {
    const onStartAgain = vi.fn();
    const { rerender } = render(<button type="button">Undoing…</button>);
    screen.getByRole('button', { name: 'Undoing…' }).focus();

    rerender(<UndoneCard onStartAgain={onStartAgain} />);
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Start again' }),
    );
  });

  it('takes no focus when the route comes back', () => {
    // Next keeps a visited route in <Activity>: shown again, its refs
    // attach again to the same nodes, with focus on the page
    const shown = (mode: 'hidden' | 'visible') => (
      <Activity mode={mode}>
        <UndoneCard onStartAgain={vi.fn()} />
      </Activity>
    );
    const { rerender } = render(shown('visible'));
    act(() => (document.activeElement as HTMLElement | null)?.blur());
    const focus = vi.spyOn(HTMLElement.prototype, 'focus');
    rerender(shown('hidden'));
    rerender(shown('visible'));
    expect(focus).not.toHaveBeenCalled();
    focus.mockRestore();
  });
});
