'use client';

import { type FocusEvent, type PointerEvent, useEffect, useRef } from 'react';

/**
 * How long a fine pointer rests on a control before it counts as intent:
 * long enough that one crossing a row of tiles on its way elsewhere costs no
 * request, short enough to start well before the click
 */
export const HOVER_INTENT_MS = 150;

type Options = Readonly<{
  /** false: nothing counts as intent */
  enabled?: boolean;
  /** The pointer rested, or keyboard focus came */
  onIntent: () => void;
  /** The pointer left, focus went, or `resetKey` changed */
  onDrop?: () => void;
  /** A press began */
  onPress?: () => void;
  /** A new value ends a hover still waiting (what it was for changed) */
  resetKey?: unknown;
}>;

/**
 * Whether the viewer is about to act on a control: a fine pointer (mouse,
 * pen) resting on it for `HOVER_INTENT_MS`, or keyboard focus at once. A
 * press is not intent: a tap or click reads what it needs itself, so
 * neither the touch nor the focus a press brings counts, and a press cancels
 * a hover still waiting. The one rule for links (`useLinkIntent`) and the
 * welcome's posters; spread `handlers` on the control.
 */
export default function useHoverIntent({
  enabled = true,
  onDrop,
  onIntent,
  onPress,
  resetKey,
}: Options) {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // a press's own focus comes between pointerdown and pointerup
  const pressed = useRef(false);
  // A pending hover's timer is a subscription to the clock: it ends with
  // the control and with what it was for
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new `resetKey` ends the hover on the old one
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      onDrop?.();
    },
    [resetKey],
  );

  const fire = () => {
    clearTimeout(timer.current);
    if (enabled) {
      onIntent();
    }
  };
  const drop = () => {
    clearTimeout(timer.current);
    onDrop?.();
  };
  const handlers = {
    onBlur: () => {
      pressed.current = false;
      drop();
    },
    onFocus: (event: FocusEvent<Element>) => {
      if (!pressed.current && event.currentTarget.matches(':focus-visible')) {
        fire();
      }
    },
    onPointerCancel: () => {
      pressed.current = false;
    },
    onPointerDown: () => {
      clearTimeout(timer.current);
      pressed.current = true;
      onPress?.();
    },
    onPointerEnter: (event: PointerEvent<Element>) => {
      clearTimeout(timer.current);
      if (!enabled || event.pointerType === 'touch') {
        return;
      }
      timer.current = setTimeout(fire, HOVER_INTENT_MS);
    },
    onPointerLeave: drop,
    onPointerUp: () => {
      pressed.current = false;
    },
  };
  return handlers;
}
