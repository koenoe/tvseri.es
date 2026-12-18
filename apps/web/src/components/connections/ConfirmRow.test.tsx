// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { useCallback } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import MotionProvider from '@/components/motion/MotionProvider';
import ConfirmRow from './ConfirmRow';
import useConfirm from './useConfirm';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** A trigger that hides while asking, as Skip all's does */
function Asker({ pending = false }: Readonly<{ pending?: boolean }>) {
  const { ask, asking, cancel, trigger } = useConfirm<'drop'>();
  const askDrop = useCallback(() => ask('drop'), [ask]);
  const dropTrigger = trigger('drop');
  if (asking !== 'drop') {
    return (
      <button onClick={askDrop} ref={dropTrigger} type="button">
        Drop
      </button>
    );
  }
  return (
    <ConfirmRow
      confirm="Drop it"
      onCancel={cancel}
      onConfirm={vi.fn()}
      pending={pending}
    >
      Drop everything?
    </ConfirmRow>
  );
}

describe('ConfirmRow', () => {
  it('opens with focus on Cancel, in a group named by its question', () => {
    render(<Asker />);
    fireEvent.click(screen.getByRole('button', { name: 'Drop' }));
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Cancel' }),
    );
    expect(
      screen.getByRole('group', { name: 'Drop everything?' }),
    ).toBeTruthy();
  });

  it('hands focus back to the trigger on Cancel', () => {
    render(<Asker />);
    fireEvent.click(screen.getByRole('button', { name: 'Drop' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Drop' }),
    );
  });

  it('marks a destructive confirm as such, each button firing its own handler', () => {
    const onCancel = vi.fn();
    const onConfirm = vi.fn();
    render(
      <ConfirmRow
        confirm="Disconnect Netflix"
        onCancel={onCancel}
        onConfirm={onConfirm}
        pending={false}
        tone="danger"
      >
        Your Netflix history stops syncing here.
      </ConfirmRow>,
    );
    const confirm = screen.getByRole('button', { name: 'Disconnect Netflix' });
    expect(confirm.dataset.tone).toBe('danger');
    fireEvent.click(confirm);
    expect(onConfirm).toHaveBeenCalledOnce();
    expect(onCancel).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalledOnce();
    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it('keeps Cancel inert while the confirm is pending', () => {
    const onCancel = vi.fn();
    render(
      <ConfirmRow
        confirm="Drop it"
        onCancel={onCancel}
        onConfirm={vi.fn()}
        pending
      >
        Drop everything?
      </ConfirmRow>,
    );
    const cancel = screen.getByRole('button', { name: 'Cancel' });
    expect(cancel.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(cancel);
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('brings its foot into view as it rises, focus moving nothing', async () => {
    const focus = vi.spyOn(HTMLElement.prototype, 'focus');
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(0, window.innerHeight - 60, 300, 120),
    );
    let y = 0;
    const steps: number[] = [];
    vi.spyOn(window, 'scrollY', 'get').mockImplementation(() => y);
    vi.spyOn(window, 'scrollTo').mockImplementation(((to: ScrollToOptions) => {
      y = to.top ?? 0;
      steps.push(y);
    }) as typeof window.scrollTo);
    render(<Asker />, { wrapper: MotionProvider });
    fireEvent.click(screen.getByRole('button', { name: 'Drop' }));
    expect(focus).toHaveBeenLastCalledWith({ preventScroll: true });
    await waitFor(() => expect(y).toBe(76));
    expect(steps.some((step) => step > 0 && step < 76)).toBe(true);
    expect(steps).toEqual([...steps].sort((a, b) => a - b));
  });
});
