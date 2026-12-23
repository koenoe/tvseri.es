// @vitest-environment jsdom

import type { PanInfo } from 'motion/react';
import { describe, expect, it, vi } from 'vitest';

import { deckSwipe, swipeStep } from './deckSwipe';
import { PAGE_DOTS_ATTRIBUTE } from './dotStyles';

describe('swipeStep', () => {
  it('goes to the next slide on a swipe to the left', () => {
    expect(swipeStep(-80, 10)).toBe(1);
  });

  it('goes back on a swipe to the right', () => {
    expect(swipeStep(80, -10)).toBe(-1);
  });

  it('ignores a tap and a vertical scroll', () => {
    expect(swipeStep(12, 2)).toBe(0);
    expect(swipeStep(-60, 140)).toBe(0);
  });
});

describe('deckSwipe', () => {
  const dots = document.createElement('div');
  dots.setAttribute(PAGE_DOTS_ATTRIBUTE, '');
  const swipe = (event: Readonly<Record<string, unknown>> = {}) => {
    const onStep = vi.fn();
    deckSwipe(onStep).onPanEnd(
      {
        pointerType: 'touch',
        target: document.createElement('div'),
        type: 'pointerup',
        ...event,
      } as unknown as PointerEvent,
      { offset: { x: -80, y: 0 } } as PanInfo,
    );
    return onStep;
  };

  it('steps on a touch swipe', () => {
    expect(swipe()).toHaveBeenCalledExactlyOnceWith(1);
  });

  it.each([
    ['a mouse', { pointerType: 'mouse' }],
    ['a move the browser took over', { type: 'pointercancel' }],
    ['a drag on the dots', { target: dots }],
  ])('ignores %s', (_, event) => {
    expect(swipe(event)).not.toHaveBeenCalled();
  });
});
