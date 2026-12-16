// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { Activity, createElement, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  enabled: [] as boolean[],
  /** fails the seed in flight, as `ensureSeries` answering false */
  failSeed: (() => {}) as () => void,
  view: undefined as object | undefined,
}));
const showToast = vi.hoisted(() => vi.fn());

vi.mock('./hooks', () => ({
  useEnsureSeries: (_id: number, enabled: boolean, onFailed?: () => void) => {
    state.enabled.push(enabled);
    state.failSeed = () => onFailed?.();
    return state.view;
  },
}));
vi.mock('@/components/ui/toast/showToast', () => ({ showToast }));

import useIntentSeed, { SEED_TIMEOUT_MS } from './useIntentSeed';

beforeEach(() => {
  vi.useFakeTimers();
  state.view = undefined;
  state.enabled = [];
  showToast.mockClear();
});
afterEach(() => vi.useRealTimers());

describe('useIntentSeed', () => {
  it('runs a click at once when the show is seeded', () => {
    state.view = {};
    const { result } = renderHook(() => useIntentSeed(1));
    const action = vi.fn();
    act(() => {
      void result.current.run(action);
    });
    expect(action).toHaveBeenCalledOnce();
    expect(result.current.pending).toBe(false);
  });

  it('queues a click, shows pending, and runs it when the seed lands', () => {
    const { result, rerender } = renderHook(() => useIntentSeed(1));
    const action = vi.fn();
    act(() => {
      void result.current.run(action);
    });
    expect(result.current.pending).toBe(true);
    expect(action).not.toHaveBeenCalled();
    state.view = {};
    act(() => rerender());
    expect(action).toHaveBeenCalledOnce();
    expect(result.current.pending).toBe(false);
  });

  it('drops the click with the error toast when the seed never lands, then re-arms', () => {
    const { result } = renderHook(() => useIntentSeed(1));
    const action = vi.fn();
    const onFail = vi.fn();
    act(() => {
      void result.current.run(action, onFail);
    });
    act(() => {
      vi.advanceTimersByTime(SEED_TIMEOUT_MS);
    });
    expect(action).not.toHaveBeenCalled();
    expect(onFail).toHaveBeenCalledOnce();
    expect(showToast).toHaveBeenCalledWith(
      expect.objectContaining({ tone: 'error' }),
    );
    expect(result.current.pending).toBe(false);
    expect(state.enabled.at(-1)).toBe(false);
    act(() => result.current.intent());
    expect(state.enabled.at(-1)).toBe(true);
  });

  it('fetches again on the next intent after a hover seed failed', () => {
    const { result } = renderHook(() => useIntentSeed(1));
    act(() => result.current.intent());
    expect(state.enabled.at(-1)).toBe(true);
    act(() => state.failSeed());
    expect(state.enabled.at(-1)).toBe(false);
    expect(showToast).not.toHaveBeenCalled();
    act(() => result.current.intent());
    expect(state.enabled.at(-1)).toBe(true);
  });

  it('drops a waiting click at once when its seed fails', () => {
    const { result } = renderHook(() => useIntentSeed(1));
    const onFail = vi.fn();
    act(() => {
      void result.current.run(vi.fn(), onFail);
    });
    act(() => state.failSeed());
    expect(onFail).toHaveBeenCalledOnce();
    expect(result.current.pending).toBe(false);
    expect(showToast).toHaveBeenCalledWith(
      expect.objectContaining({ tone: 'error' }),
    );
    act(() => {
      vi.advanceTimersByTime(SEED_TIMEOUT_MS);
    });
    expect(showToast).toHaveBeenCalledOnce();
  });

  // `pressMark` keeps the control inert until `run` settles
  it('drops a waiting click when the control goes away, settling its press', async () => {
    const { result, unmount } = renderHook(() => useIntentSeed(1));
    const action = vi.fn();
    const onFail = vi.fn();
    let pressed: Promise<unknown> = Promise.resolve();
    act(() => {
      pressed = result.current.run(action, onFail);
    });
    const settled = vi.fn();
    void pressed.then(settled);
    unmount();
    await vi.runAllTimersAsync();
    expect(settled).toHaveBeenCalledWith(undefined);
    expect(onFail).toHaveBeenCalledOnce();
    expect(action).not.toHaveBeenCalled();
    expect(showToast).not.toHaveBeenCalled();
  });

  it('comes back unpressed when its page was hidden with a click waiting', async () => {
    let mode: 'hidden' | 'visible' = 'visible';
    const wrapper = ({ children }: Readonly<{ children: ReactNode }>) =>
      createElement(Activity, { children, mode });
    const { rerender, result } = renderHook(() => useIntentSeed(1), {
      wrapper,
    });
    const onFail = vi.fn();
    act(() => {
      void result.current.run(vi.fn(), onFail);
    });
    expect(result.current.pending).toBe(true);
    mode = 'hidden';
    act(() => rerender());
    mode = 'visible';
    act(() => rerender());
    await vi.runAllTimersAsync();
    expect(result.current.pending).toBe(false);
    expect(onFail).toHaveBeenCalledOnce();
  });
});
