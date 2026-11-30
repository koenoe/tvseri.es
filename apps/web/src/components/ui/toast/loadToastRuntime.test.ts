// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

const Nothing = () => null;
/** What the loader hands its callers, for a load that works */
const STAND_IN = { ToastCard: Nothing, Toaster: Nothing, toast: {} };

/** A fresh copy of the loader: nothing loaded yet */
const freshLoader = async () => {
  vi.resetModules();
  return import('./loadToastRuntime');
};

afterEach(() => {
  vi.doUnmock('./toastRuntime');
});

describe('withToastRuntime', () => {
  it('runs calls made before the code is in, in the order they were made', async () => {
    const { getToastRuntime, withToastRuntime } = await freshLoader();
    expect(getToastRuntime()).toBeNull();
    const order: string[] = [];

    withToastRuntime(() => order.push('dismiss E1'));
    withToastRuntime(() => order.push('show E2'));
    expect(order).toEqual([]);

    await vi.waitFor(() => expect(order).toEqual(['dismiss E1', 'show E2']));
    // once in, a call runs at once
    withToastRuntime(() => order.push('show E3'));
    expect(order.at(-1)).toBe('show E3');
  });

  it('tells the caller when the code fails to load, and tries again on the next call', async () => {
    let attempts = 0;
    vi.doMock('./toastRuntime', () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error('chunk failed');
      }
      return STAND_IN;
    });
    const { withToastRuntime } = await freshLoader();
    const failed = vi.fn();
    const used = vi.fn();

    withToastRuntime(used, failed);
    await vi.waitFor(() => expect(failed).toHaveBeenCalledTimes(1));
    expect(used).not.toHaveBeenCalled();

    withToastRuntime(used, failed);
    await vi.waitFor(() => expect(used).toHaveBeenCalledTimes(1));
    expect(failed).toHaveBeenCalledTimes(1);
  });
});
