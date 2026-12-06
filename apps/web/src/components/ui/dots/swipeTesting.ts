import { act, fireEvent } from '@testing-library/react';

import { loadMax } from '@/components/motion/useMaxFeatures';

const nextFrame = () =>
  new Promise<void>((resolve) => {
    requestAnimationFrame(() => resolve());
  });

const pointer = (pointerType: string, x: number, y: number) => ({
  button: 0,
  clientX: x,
  clientY: y,
  isPrimary: true,
  pageX: x,
  pageY: y,
  pointerId: 1,
  pointerType,
});

/**
 * A finished one-finger move of `dx`, `dy` px on `target` (a touch stays with
 * the element it started on), as Motion's pan reads it (its window listeners,
 * a frame per move), once
 * `domMax` has loaded (`MaxMotion`). `end: 'pointercancel'` is a move the
 * browser took over (a pinch, an edge swipe).
 */
export async function swipe(
  target: Element,
  dx: number,
  dy: number,
  {
    end = 'pointerup',
    pointerType = 'touch',
  }: Readonly<{
    end?: 'pointerup' | 'pointercancel';
    pointerType?: string;
  }> = {},
) {
  await act(async () => {
    await loadMax();
  });
  await act(async () => {
    fireEvent.pointerDown(target, pointer(pointerType, 100, 100));
    for (const share of [0.25, 0.5, 0.75, 1]) {
      fireEvent.pointerMove(
        target,
        pointer(pointerType, 100 + dx * share, 100 + dy * share),
      );
      await nextFrame();
    }
    const last = pointer(pointerType, 100 + dx, 100 + dy);
    if (end === 'pointercancel') {
      fireEvent.pointerCancel(target, last);
    } else {
      fireEvent.pointerUp(target, last);
    }
    // Motion calls `onPanEnd` after the frame's render
    await nextFrame();
  });
}
