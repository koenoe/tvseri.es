// @vitest-environment jsdom
import { act, render, waitFor } from '@testing-library/react';
import { Activity } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { popLayer, pushLayer } from '@/components/ui/layer/topLayer';
import { REDUCED_MOTION } from '@/lib/media/breakpoints';

import useAutoAdvance from './useAutoAdvance';

let report: (ratio: number) => void = () => {};
class FakeIntersection {
  constructor(
    callback: (entries: Array<{ intersectionRatio: number }>) => void,
  ) {
    report = (ratio) => callback([{ intersectionRatio: ratio }]);
  }
  observe = vi.fn();
  disconnect = vi.fn();
}

type State = ReturnType<typeof useAutoAdvance>;
let state: State;
const onBackInView = vi.fn();

function Probe() {
  state = useAutoAdvance({ onBackInView });
  return <section ref={state.observe} />;
}

const setHidden = (hidden: boolean) => {
  Object.defineProperty(document, 'hidden', {
    configurable: true,
    value: hidden,
  });
  document.dispatchEvent(new Event('visibilitychange'));
};

describe('useAutoAdvance', () => {
  beforeEach(() => {
    vi.stubGlobal('IntersectionObserver', FakeIntersection);
    onBackInView.mockClear();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    setHidden(false);
    document.body.innerHTML = '';
  });

  it('runs once hydrated, with nothing holding it', () => {
    render(<Probe />);
    expect(state.running).toBe(true);
  });

  it('holds below half on screen and calls back when it is back', () => {
    render(<Probe />);
    act(() => report(0.25));
    expect(state.running).toBe(false);
    act(() => report(0.5));
    expect(state.running).toBe(true);
    expect(onBackInView).toHaveBeenCalledOnce();
  });

  // Next keeps a visited page mounted but hidden (Activity): Home left
  // scrolled past the spotlight, then shown again at the top (the logo)
  it('runs again when its page shows in view after it was hidden scrolled away', () => {
    const page = (mode: 'hidden' | 'visible') => (
      <Activity mode={mode}>
        <Probe />
      </Activity>
    );
    const { rerender } = render(page('visible'));
    act(() => report(0.25));
    rerender(page('hidden'));
    rerender(page('visible'));
    act(() => report(1));
    expect(state.running).toBe(true);
    expect(onBackInView).toHaveBeenCalledOnce();
  });

  it('paused by the reader, back in view it keeps its place (no call back)', () => {
    render(<Probe />);
    act(() => state.pause('user', true));
    act(() => report(0.25));
    act(() => report(0.5));
    expect(onBackInView).not.toHaveBeenCalled();
    expect(state.running).toBe(false);
  });

  it('holds while the tab is hidden', () => {
    render(<Probe />);
    act(() => setHidden(true));
    expect(state.running).toBe(false);
    act(() => setHidden(false));
    expect(state.running).toBe(true);
  });

  it('holds while a dialog or search is open over the page', () => {
    render(<Probe />);
    const dialog = document.createElement('dialog');
    act(() => pushLayer(dialog));
    expect(state.running).toBe(false);
    act(() => popLayer(dialog));
    expect(state.running).toBe(true);
  });

  it('holds while the menu makes the page inert', async () => {
    const { container } = render(<Probe />);
    act(() => container.setAttribute('inert', ''));
    await waitFor(() => expect(state.running).toBe(false));
    act(() => container.removeAttribute('inert'));
    await waitFor(() => expect(state.running).toBe(true));
  });

  describe('a reader who asked for reduced motion', () => {
    let reduce = true;
    let change = () => {};
    beforeEach(() => {
      reduce = true;
      vi.stubGlobal(
        'matchMedia',
        vi.fn((query: string) => ({
          addEventListener: (_type: string, listener: () => void) => {
            change = listener;
          },
          get matches() {
            return query === REDUCED_MOTION && reduce;
          },
          media: query,
          removeEventListener: vi.fn(),
        })),
      );
    });

    it('never advances by itself: no autoplay, no timer', () => {
      vi.useFakeTimers();
      render(<Probe />);
      expect(state.running).toBe(false);
      expect(state.reducedMotion).toBe(true);
      expect(vi.getTimerCount()).toBe(0);
      vi.useRealTimers();
    });

    it('has no play to press: the reader’s play leaves it still', () => {
      render(<Probe />);
      act(() => state.pause('user', false));
      expect(state.running).toBe(false);
    });

    it('follows the setting as it changes', () => {
      render(<Probe />);
      act(() => {
        reduce = false;
        change();
      });
      expect(state.running).toBe(true);
      expect(state.reducedMotion).toBe(false);
      act(() => {
        reduce = true;
        change();
      });
      expect(state.running).toBe(false);
    });
  });

  it('a mouse over it never holds it: only focus listeners', () => {
    render(<Probe />);
    expect(Object.keys(state.handlers).sort()).toEqual(['onBlur', 'onFocus']);
  });

  it('every reason holds it on its own; no timer runs meanwhile', () => {
    vi.useFakeTimers();
    render(<Probe />);
    act(() => state.pause('touch', true));
    act(() => state.pause('user', true));
    act(() => state.pause('touch', false));
    expect(state.running).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
    act(() => state.pause('user', false));
    expect(state.running).toBe(true);
    vi.useRealTimers();
  });
});
