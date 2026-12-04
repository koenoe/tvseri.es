// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { Activity } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import MotionProvider from '@/components/motion/MotionProvider';

import PickSwitcher from './PickSwitcher';

afterEach(cleanup);

const NOT_NOW = { name: 'Not now, show another pick' };

const switcher = (cards: ReadonlyArray<string>) => (
  <MotionProvider>
    <button type="button">Elsewhere</button>
    <PickSwitcher
      cards={cards.map((card) => <p key={card}>{card}</p>)}
      fallback={<p>Nothing in progress</p>}
    />
  </MotionProvider>
);

describe('PickSwitcher', () => {
  it('keeps focus on Not now while the picks swap', () => {
    render(switcher(['The Bear', 'Severance']));
    const notNow = screen.getByRole('button', NOT_NOW);
    notNow.focus();
    fireEvent.click(notNow);
    expect(screen.getAllByText('Severance')).toHaveLength(1);
    expect(document.activeElement).toBe(notNow);
  });

  it('hands focus to the empty line when the last pick goes', () => {
    render(switcher(['The Bear']));
    const notNow = screen.getByRole('button', NOT_NOW);
    notNow.focus();
    fireEvent.click(notNow);
    expect(document.activeElement?.textContent).toBe('Nothing in progress');
  });

  it('leaves focus where it is when the picks run out without a press', () => {
    const { rerender } = render(switcher(['The Bear', 'Severance']));
    fireEvent.click(screen.getByRole('button', NOT_NOW));
    screen.getByRole('button', { name: 'Elsewhere' }).focus();
    // a refresh brings fewer picks than the one shown
    rerender(switcher(['The Bear']));
    expect(document.activeElement?.textContent).toBe('Elsewhere');
  });

  it('takes no focus when it opens with no picks left', () => {
    render(switcher([]));
    expect(document.activeElement).toBe(document.body);
  });

  it('takes no focus when the route comes back after the last pick went', () => {
    // Next keeps a visited route in <Activity>: shown again, its refs
    // attach again with no press (and Safari leaves focus on the page)
    const shown = (mode: 'hidden' | 'visible') => (
      <Activity mode={mode}>{switcher(['The Bear'])}</Activity>
    );
    const { rerender } = render(shown('visible'));
    fireEvent.click(screen.getByRole('button', NOT_NOW));
    act(() => (document.activeElement as HTMLElement | null)?.blur());
    const focus = vi.spyOn(HTMLElement.prototype, 'focus');
    rerender(shown('hidden'));
    rerender(shown('visible'));
    expect(focus).not.toHaveBeenCalled();
    focus.mockRestore();
  });

  it('without an empty line, hands focus to the section’s heading and leaves no box', () => {
    const { container } = render(
      <MotionProvider>
        <section aria-labelledby="shelf-title">
          <h2 id="shelf-title">Watching</h2>
          <PickSwitcher cards={[<p key="bear">The Bear</p>]} fallback={null} />
        </section>
      </MotionProvider>,
    );
    const notNow = screen.getByRole('button', NOT_NOW);
    notNow.focus();
    fireEvent.click(notNow);
    expect(document.activeElement).toBe(
      screen.getByRole('heading', { name: 'Watching' }),
    );
    expect(container.querySelector('section')?.children).toHaveLength(1);
  });
});
