// @vitest-environment jsdom

import { act, fireEvent, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import useSheetSwipe from './useSheetSwipe';

/** A phone bottom sheet: the panel in its dialog, over its dim */
function Sheet({ onClose }: Readonly<{ onClose: () => void }>) {
  const panel = useRef<HTMLDivElement>(null);
  const swipe = useSheetSwipe(panel, onClose);
  return (
    <dialog open>
      <div data-dialog-backdrop="" />
      <div data-testid="panel" ref={panel} {...swipe}>
        <p>Season 2</p>
      </div>
    </dialog>
  );
}

const FINGER = {
  button: 0,
  isPrimary: true,
  pointerId: 1,
  pointerType: 'touch',
} as const;

function draw() {
  const onClose = vi.fn();
  render(<Sheet onClose={onClose} />);
  const panel = screen.getByTestId('panel');
  // jsdom lays nothing out: a 400px sheet 300px down the screen
  Object.defineProperty(panel, 'offsetTop', { value: 300 });
  Object.defineProperty(panel, 'offsetHeight', { value: 400 });
  return { onClose, panel, start: screen.getByText('Season 2') };
}

/** Where the browser draws the panel now, mid-transition */
function drawnAt(panel: HTMLElement, translate: string) {
  const real = window.getComputedStyle;
  vi.spyOn(window, 'getComputedStyle').mockImplementation((element, pseudo) => {
    const style = real(element, pseudo);
    return element === panel
      ? ({ ...style, translate } as CSSStyleDeclaration)
      : style;
  });
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('useSheetSwipe', () => {
  it('the sheet follows the finger down', () => {
    const { panel, start } = draw();
    fireEvent.pointerDown(start, { ...FINGER, clientX: 50, clientY: 400 });
    fireEvent.pointerMove(start, { ...FINGER, clientX: 50, clientY: 440 });
    expect(panel.style.translate).toBe('0px 40px');
  });

  it('grabbed while it settles back, it moves on from where it is drawn', () => {
    const { panel, start } = draw();
    // let go short of closing: it settles back from 60px over 500ms
    drawnAt(panel, '0px 36px');
    fireEvent.pointerDown(start, { ...FINGER, clientX: 50, clientY: 400 });
    fireEvent.pointerMove(start, { ...FINGER, clientX: 50, clientY: 420 });
    expect(panel.style.translate).toBe('0px 56px');
  });

  it('once a swipe has closed it, a grab while it leaves moves nothing', () => {
    vi.useFakeTimers();
    const { onClose, panel, start } = draw();
    fireEvent.pointerDown(start, { ...FINGER, clientX: 50, clientY: 400 });
    fireEvent.pointerMove(start, { ...FINGER, clientX: 50, clientY: 600 });
    fireEvent.pointerUp(start, { ...FINGER, clientX: 50, clientY: 600 });
    expect(panel.style.translate).toBe('0px 400px');
    fireEvent.pointerDown(start, { ...FINGER, clientX: 50, clientY: 500 });
    fireEvent.pointerMove(start, { ...FINGER, clientX: 50, clientY: 540 });
    expect(panel.style.translate).toBe('0px 400px');
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
