// @vitest-environment jsdom

import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import useSwipeToClose, { type SwipeRelease } from './useSwipeToClose';

function Layer({
  onMove,
  onPress,
  onRelease,
}: Readonly<{
  onMove: (dy: number) => void;
  onRelease: (release: SwipeRelease | null) => void;
  onPress?: () => void;
}>) {
  const handlers = useSwipeToClose({ onMove, onRelease });
  return (
    <div data-testid="layer" {...handlers}>
      sheet
      <button onClick={onPress} type="button">
        Watched next episode
      </button>
    </div>
  );
}

const finger = (pointerId: number, isPrimary: boolean) =>
  ({ button: 0, isPrimary, pointerId, pointerType: 'touch' }) as const;
const FIRST = finger(1, true);
const SECOND = finger(2, false);

function draw() {
  const onMove = vi.fn();
  const onPress = vi.fn();
  const onRelease = vi.fn();
  render(<Layer onMove={onMove} onPress={onPress} onRelease={onRelease} />);
  return { layer: screen.getByTestId('layer'), onMove, onPress, onRelease };
}

describe('useSwipeToClose', () => {
  it('a finger swiping down moves the layer and lets go of it', () => {
    const { layer, onMove, onRelease } = draw();
    fireEvent.pointerDown(layer, { ...FIRST, clientX: 50, clientY: 100 });
    fireEvent.pointerMove(layer, { ...FIRST, clientX: 50, clientY: 160 });
    fireEvent.pointerUp(layer, { ...FIRST, clientX: 50, clientY: 160 });
    expect(onMove).toHaveBeenLastCalledWith(60);
    expect(onRelease).toHaveBeenCalledWith(expect.objectContaining({ dy: 60 }));
  });

  it('a second finger mid-swipe leaves the swipe to the first', () => {
    const { layer, onMove, onRelease } = draw();
    fireEvent.pointerDown(layer, { ...FIRST, clientX: 50, clientY: 100 });
    fireEvent.pointerMove(layer, { ...FIRST, clientX: 50, clientY: 140 });
    fireEvent.pointerDown(layer, { ...SECOND, clientX: 200, clientY: 300 });
    fireEvent.pointerMove(layer, { ...SECOND, clientX: 200, clientY: 500 });
    fireEvent.pointerUp(layer, { ...SECOND, clientX: 200, clientY: 500 });
    expect(onRelease).not.toHaveBeenCalled();
    fireEvent.pointerMove(layer, { ...FIRST, clientX: 50, clientY: 170 });
    expect(onMove).toHaveBeenLastCalledWith(70);
    fireEvent.pointerUp(layer, { ...FIRST, clientX: 50, clientY: 170 });
    expect(onRelease).toHaveBeenCalledTimes(1);
    expect(onRelease).toHaveBeenCalledWith(expect.objectContaining({ dy: 70 }));
  });

  it('another pointer cancelled leaves the swipe going', () => {
    const { layer, onMove, onRelease } = draw();
    fireEvent.pointerDown(layer, { ...FIRST, clientX: 50, clientY: 100 });
    fireEvent.pointerMove(layer, { ...FIRST, clientX: 50, clientY: 140 });
    fireEvent.pointerCancel(layer, SECOND);
    fireEvent.pointerMove(layer, { ...FIRST, clientX: 50, clientY: 150 });
    expect(onMove).toHaveBeenLastCalledWith(50);
    expect(onRelease).not.toHaveBeenCalled();
  });

  // A short swipe that settles the sheet back still ends in the click the
  // browser sends on the finger's lift: it must not press the key under it
  it('a swipe that starts on a button swallows its click; the next tap presses it', () => {
    const { onPress } = draw();
    const key = screen.getByRole('button', { name: 'Watched next episode' });
    fireEvent.pointerDown(key, { ...FIRST, clientX: 50, clientY: 100 });
    fireEvent.pointerMove(key, { ...FIRST, clientX: 50, clientY: 130 });
    fireEvent.pointerUp(key, { ...FIRST, clientX: 50, clientY: 130 });
    fireEvent.click(key);
    expect(onPress).not.toHaveBeenCalled();

    fireEvent.pointerDown(key, { ...FIRST, clientX: 50, clientY: 100 });
    fireEvent.pointerUp(key, { ...FIRST, clientX: 50, clientY: 100 });
    fireEvent.click(key);
    expect(onPress).toHaveBeenCalledOnce();
  });
});
