import { type TransitionEvent, useRef, useState } from 'react';

import { EASE_OUT_CSS } from '@/components/motion/ease';
import { MOVE_EASE_CSS } from '@/components/motion/springs';
import { REDUCED_MOTION } from '@/lib/media/breakpoints';
import { matchesNow } from '@/lib/media/useMediaQuery';

import { nearestWall, restingWall, withGive } from './zoomSteps';

/** The property the whole zoom is drawn from (`wall.module.css`) */
export const WALL_Z = '--wall-z';

/** The `move` spring at a slower response (0.45): a whole wall moves, not a card */
const FADE = { duration: 200, easing: EASE_OUT_CSS } as const;
const GLIDE = `${WALL_Z} 552ms ${MOVE_EASE_CSS}`;

/**
 * Which wall is in view, and the moves between them. The place in between is
 * the section's own `--wall-z`, written straight on it (a drag never renders)
 * and moved by a CSS transition, so a press or a drag takes over from wherever
 * it is. State holds what the walls themselves need: the one in view, and the
 * longest one drawn meanwhile.
 */
export default function useWallZoom(start: number, last: number) {
  const ref = useRef<HTMLElement>(null);
  const wallRef = useRef<HTMLDivElement>(null);
  const [level, setLevel] = useState(start);
  const [reach, setReach] = useState(start);

  const now = () => {
    const section = ref.current;
    const drawn = section
      ? Number.parseFloat(getComputedStyle(section).getPropertyValue(WALL_Z))
      : Number.NaN;
    return Number.isNaN(drawn) ? level : drawn;
  };

  const draw = (z: number, transition: string) => {
    ref.current?.style.setProperty('transition', transition);
    ref.current?.style.setProperty(WALL_Z, String(z));
  };

  const showing = (z: number) => {
    setLevel(nearestWall(z, last));
    setReach(Math.min(last, Math.ceil(z)));
  };

  /** At once: a key pressed again and again, or a drag under the finger */
  const put = (z: number) => {
    const drawn = withGive(z, last);
    draw(drawn, 'none');
    showing(Math.max(0, drawn));
  };

  const glideTo = (wall: number) => {
    const from = now();
    if (from === wall || matchesNow(REDUCED_MOTION)) {
      put(wall);
      // without the zoom the other wall fades in
      if (from !== wall) {
        wallRef.current?.animate?.({ opacity: [0, 1] }, FADE);
      }
      return;
    }
    draw(wall, GLIDE);
    setLevel(wall);
    setReach(Math.min(last, Math.max(wall, Math.ceil(from))));
  };

  return {
    glideTo,
    /** Stops where it is, for a drag or a pinch to go on from; its place */
    hold: () => {
      const z = now();
      put(z);
      return z;
    },
    level,
    onTransitionEnd: (event: TransitionEvent) => {
      if (event.propertyName === WALL_Z) {
        setReach(level);
      }
    },
    put,
    reach,
    ref,
    /** Lets go at `z`, moving `speed` walls a second */
    settle: (z: number, speed: number) => glideTo(restingWall(z, speed, last)),
    wallRef,
  };
}

export type WallZoom = ReturnType<typeof useWallZoom>;
