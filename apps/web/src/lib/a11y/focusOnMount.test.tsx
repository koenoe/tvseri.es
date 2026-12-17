// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { Activity } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  focusOnMount,
  focusOnMountIfLost,
  focusOnMountInPlace,
} from './focusOnMount';

afterEach(cleanup);

// Next keeps a visited route in <Activity>: shown again, its refs attach
// again to the same nodes
const confirm = (
  mode: 'hidden' | 'visible',
  ref: typeof focusOnMount = focusOnMount,
) => (
  <Activity mode={mode}>
    <button ref={ref} type="button">
      Cancel
    </button>
  </Activity>
);

describe.each([
  ['focusOnMount', focusOnMount],
  ['focusOnMountInPlace', focusOnMountInPlace],
])('%s', (_, ref) => {
  it('focuses the control as it mounts', () => {
    render(confirm('visible', ref));
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Cancel' }),
    );
  });

  it('moves no focus when the route comes back', () => {
    const { rerender } = render(confirm('visible', ref));
    act(() => (document.activeElement as HTMLElement | null)?.blur());
    const focus = vi.spyOn(HTMLElement.prototype, 'focus');
    rerender(confirm('hidden', ref));
    rerender(confirm('visible', ref));
    expect(focus).not.toHaveBeenCalled();
    focus.mockRestore();
  });
});

describe('focusOnMountIfLost', () => {
  it('takes focus that was lost, as what held it left', () => {
    render(confirm('visible', focusOnMountIfLost));
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Cancel' }),
    );
  });

  it('leaves focus the viewer has elsewhere', () => {
    const elsewhere = document.createElement('button');
    document.body.append(elsewhere);
    elsewhere.focus();
    render(confirm('visible', focusOnMountIfLost));
    expect(document.activeElement).toBe(elsewhere);
    elsewhere.remove();
  });
});
