import { act } from '@testing-library/react';
import { vi } from 'vitest';

const FRAME = 16;

/**
 * Plays `ms` of frames one at a time on a file's faked
 * `requestAnimationFrame` and `performance` (installed in `vi.hoisted`,
 * before Motion takes them as it loads), each in its own act as a browser's
 * frame is its own task, so exits that finished leave the DOM before the
 * next. A fold's middle and end are then frames played, never a wait on a
 * worker's real clock.
 */
export async function playFrames(ms: number): Promise<void> {
  for (let played = 0; played < ms; played += FRAME) {
    act(() => {
      vi.advanceTimersByTime(FRAME);
    });
    await act(async () => {});
  }
}
