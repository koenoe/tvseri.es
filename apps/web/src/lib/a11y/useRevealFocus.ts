import { useCallback, useLayoutEffect, useRef } from 'react';

/**
 * Focus for what a press reveals ("Show all": the first row it opened).
 * `arm` goes in the press; `ref` goes on the part that press mounts, which
 * `focus` then focuses as it attaches, in the press's own commit and only
 * then. Next keeps a visited route in <Activity>, and showing it again
 * attaches every ref again: a ref that focused on attach pulled focus, and
 * the page's scroll, to a row nobody pressed for. A press whose part didn't
 * attach (Show all again while the rows still fold shut keeps them)
 * disarms with its commit, so no later attach takes it up.
 */
export function useRevealFocus<T extends HTMLElement>(
  /** A module constant, so the ref stays one function */
  focus: (node: T) => void,
) {
  const armed = useRef(false);
  const arm = useCallback(() => {
    armed.current = true;
  }, []);
  const ref = useCallback(
    (node: T | null) => {
      if (node && armed.current) {
        armed.current = false;
        focus(node);
      }
    },
    [focus],
  );
  // Every commit: a part's ref attaches before its parent's layout effects
  // run, so the press's part has had its turn by now
  useLayoutEffect(() => {
    armed.current = false;
  });
  return { arm, ref } as const;
}
