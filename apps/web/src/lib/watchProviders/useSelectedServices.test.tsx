// @vitest-environment jsdom

import {
  act,
  cleanup,
  render,
  renderHook,
  screen,
} from '@testing-library/react';
import type { WatchProvider } from '@tvseri.es/schemas';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useSelectedServices } from './useSelectedServices';

/**
 * Get started and Settings save services through this one hook: a save that
 * fails after a later one succeeded must not hide what the server has.
 */

type Answer = Readonly<{
  data?: ReadonlyArray<WatchProvider>;
  ok: boolean;
}>;
const pending: Array<(answer: Answer) => void> = [];
/** The ids each save sent: the API names the services itself */
const sent: Array<ReadonlyArray<number>> = [];

vi.mock('./actions', () => ({
  updateWatchProviders: (
    input: Readonly<{ watchProviders: ReadonlyArray<object> }>,
  ) => {
    // Ids and nothing else
    sent.push(
      input.watchProviders.map((p) => {
        expect(Object.keys(p)).toEqual(['id']);
        return (p as Readonly<{ id: number }>).id;
      }),
    );
    return new Promise<Answer>((resolve) => pending.push(resolve));
  },
}));
const toast = vi.fn();
vi.mock('@/components/ui/toast/showToast', () => ({
  showToast: (input: unknown) => toast(input),
}));

const service = (id: number, name: string) =>
  ({ id, logo: '', logoPath: '', name }) as WatchProvider;
const A = service(8, 'Netflix');
const B = service(9, 'Prime Video');
const names = (list: ReadonlyArray<WatchProvider>) => list.map((p) => p.name);

beforeEach(() => {
  pending.length = 0;
  sent.length = 0;
  toast.mockClear();
});
// React entangles every async transition: a save a test left unanswered
// would hold back the next test's commits
afterEach(async () => {
  await act(async () => {
    for (const answer of pending) {
      answer({ ok: false });
    }
  });
  cleanup();
});

describe('useSelectedServices', () => {
  it('a save that fails after a later one succeeded keeps what the server has', async () => {
    const { result } = renderHook(() =>
      useSelectedServices([], { undo: false }),
    );
    act(() => result.current.toggle(A));
    act(() => result.current.toggle(B));
    expect(sent).toEqual([[8], [8, 9]]);

    await act(async () => pending[1]?.({ ok: true }));
    await act(async () => pending[0]?.({ ok: false }));

    expect(names(result.current.selected)).toEqual(['Netflix', 'Prime Video']);
    expect(toast).toHaveBeenCalledTimes(1);
    expect(toast).toHaveBeenCalledWith(
      expect.objectContaining({ tone: 'error' }),
    );
  });

  it('a thrown save is a failed save: back to the list it started with', async () => {
    const { result } = renderHook(() => useSelectedServices([B]));
    act(() => result.current.toggle(A));
    await act(async () => {
      pending[0]?.(Promise.reject(new Error('offline')) as never);
    });
    expect(names(result.current.selected)).toEqual(['Prime Video']);
  });

  it('`undo: false` leaves out the Undo toast', () => {
    const { result } = renderHook(() =>
      useSelectedServices([], { undo: false }),
    );
    act(() => result.current.toggle(A));
    expect(toast).not.toHaveBeenCalled();
  });

  it('by default each tap offers Undo', () => {
    const { result } = renderHook(() => useSelectedServices([]));
    act(() => result.current.toggle(A));
    expect(toast).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Added Netflix' }),
    );
  });

  it('a reorder saves the list in its new order, shows it at once, and toasts nothing', async () => {
    const { result } = renderHook(() => useSelectedServices([A, B]));
    act(() => result.current.reorder([B.id, A.id]));
    expect(sent).toEqual([[9, 8]]);
    expect(names(result.current.selected)).toEqual(['Prime Video', 'Netflix']);
    await act(async () => pending[0]?.({ ok: true }));
    expect(names(result.current.selected)).toEqual(['Prime Video', 'Netflix']);
    expect(toast).not.toHaveBeenCalled();
  });

  it('the order it already has sends nothing', () => {
    const { result } = renderHook(() => useSelectedServices([A, B]));
    act(() => result.current.reorder([A.id, B.id]));
    expect(sent).toEqual([]);
  });

  it('a removal the API refused (a connected service) puts it back where it was and says why', async () => {
    let toggle: (provider: WatchProvider) => void = () => undefined;
    function Probe() {
      const services = useSelectedServices([A, B], { undo: false });
      toggle = services.toggle;
      return <p>{names(services.selected).join(', ')}</p>;
    }
    render(<Probe />);
    act(() => toggle(A));
    expect(screen.getByRole('paragraph').textContent).toBe('Prime Video');

    await act(async () => pending[0]?.({ data: [A, B], ok: true }));

    expect(await screen.findByText('Netflix, Prime Video')).toBeDefined();
    expect(toast).toHaveBeenLastCalledWith({
      title:
        'Netflix syncs, so it stays. Disconnect it in Connected apps to remove it.',
    });
  });

  it('removing a connected service says only why it stays: no Undo toast first', async () => {
    const { result } = renderHook(() => useSelectedServices([A, B]));
    act(() => result.current.toggle(A));
    expect(toast).not.toHaveBeenCalled();

    await act(async () => pending[0]?.({ data: [A, B], ok: true }));

    expect(toast).toHaveBeenCalledTimes(1);
    expect(toast).toHaveBeenCalledWith({
      title:
        'Netflix syncs, so it stays. Disconnect it in Connected apps to remove it.',
    });
  });

  it('a removal the API took offers Undo once it saved', async () => {
    const { result } = renderHook(() => useSelectedServices([A, B]));
    act(() => result.current.toggle(A));
    await act(async () => pending[0]?.({ data: [B], ok: true }));

    expect(toast).toHaveBeenCalledTimes(1);
    expect(toast).toHaveBeenCalledWith(
      expect.objectContaining({
        action: expect.objectContaining({ label: 'Undo' }),
        title: 'Removed Netflix',
      }),
    );
  });

  it('a removal that failed says only that', async () => {
    const { result } = renderHook(() => useSelectedServices([A, B]));
    act(() => result.current.toggle(A));
    await act(async () => pending[0]?.({ ok: false }));

    expect(toast).toHaveBeenCalledTimes(1);
    expect(toast).toHaveBeenCalledWith(
      expect.objectContaining({ tone: 'error' }),
    );
  });

  it('a removal that saves after a newer tap leaves that tap’s toast showing', async () => {
    const C = service(10, 'Apple TV+');
    const { result } = renderHook(() => useSelectedServices([A, B]));
    act(() => result.current.toggle(A));
    act(() => result.current.toggle(C));
    expect(toast).toHaveBeenLastCalledWith(
      expect.objectContaining({ title: 'Added Apple TV+' }),
    );

    await act(async () => pending[0]?.({ data: [B], ok: true }));

    expect(toast).toHaveBeenCalledTimes(1);
  });
});
