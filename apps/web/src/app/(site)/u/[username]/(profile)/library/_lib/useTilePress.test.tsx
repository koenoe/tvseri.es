// @vitest-environment jsdom

import { act, renderHook } from '@testing-library/react';
import type { MouseEvent, PointerEvent } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { LONG_PRESS_MS } from '@/lib/longPress';
import { useTilePress } from './useTilePress';

const touchDown = { pointerType: 'touch' } as PointerEvent;
const click = () => {
  const event = { preventDefault: vi.fn() };
  return {
    event: event as unknown as MouseEvent,
    prevented: event.preventDefault,
  };
};

describe('useTilePress', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('a long press starts select mode and swallows the click that ends it', () => {
    const longPress = vi.fn();
    const { result } = renderHook(() => useTilePress(7, longPress, vi.fn()));
    act(() => result.current.touch.onPointerDown(touchDown));
    act(() => vi.advanceTimersByTime(LONG_PRESS_MS));
    expect(longPress).toHaveBeenCalledWith(7);
    const { event, prevented } = click();
    result.current.follow(event);
    expect(prevented).toHaveBeenCalled();
  });

  it('without a long press (a visitor, or a shelf with no action) the tile stays a plain link', () => {
    const { result } = renderHook(() => useTilePress(7, null, vi.fn()));
    act(() => result.current.touch.onPointerDown(touchDown));
    act(() => vi.advanceTimersByTime(LONG_PRESS_MS));
    const { event, prevented } = click();
    result.current.follow(event);
    expect(prevented).not.toHaveBeenCalled();
    const menu = { preventDefault: vi.fn() };
    result.current.touch.onContextMenu(menu);
    expect(menu.preventDefault).not.toHaveBeenCalled();
  });
});
