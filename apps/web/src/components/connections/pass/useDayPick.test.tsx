// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

import useDayPick from './useDayPick';
import {
  createWalletStore,
  setLanded,
  setOpen,
  WalletContext,
} from './WalletContext';

const THURSDAY = {
  count: 4,
  isToday: false,
  key: '2026-11-12',
  label: 'Thu Nov 12',
  letter: 'T',
};

const inWallet = () => {
  const store = createWalletStore('prime');
  const value = {
    arrival: null,
    ids: ['prime' as const],
    opened: null,
    press: () => undefined,
    store,
  };
  const wrapper = ({ children }: Readonly<{ children: ReactNode }>) => (
    <WalletContext value={value}>{children}</WalletContext>
  );
  return { store, wrapper };
};

describe('useDayPick', () => {
  // The rows of a pressed day come in one after another; a page opening
  // isn't a press, whatever day it was left on
  it('keeps the day while the pass goes back, then starts with the latest', () => {
    const { store, wrapper } = inWallet();
    const { result } = renderHook(() => useDayPick('prime'), { wrapper });
    expect(result.current).toMatchObject({ day: null, pressed: false });
    act(() => result.current.pick.onPick(THURSDAY));
    act(() => setOpen(store, null));
    expect(result.current).toMatchObject({ day: THURSDAY, pressed: true });
    act(() => setLanded(store, null));
    expect(result.current).toMatchObject({ day: null, pressed: false });
  });

  it('a landing with no day pressed draws nothing again', () => {
    const { store, wrapper } = inWallet();
    const drawn = vi.fn(() => useDayPick('prime'));
    renderHook(drawn, { wrapper });
    drawn.mockClear();
    act(() => setOpen(store, null));
    act(() => setLanded(store, null));
    expect(drawn).not.toHaveBeenCalled();
  });

  it('the same day pressed again goes back to the latest, a press too', () => {
    const { result } = renderHook(() => useDayPick('prime'));
    act(() => result.current.pick.onPick(THURSDAY));
    act(() => result.current.pick.onPick(THURSDAY));
    expect(result.current).toMatchObject({ day: null, pressed: true });
  });
});
