import { type PointerEvent, useRef } from 'react';

import type { WallZoom } from './useWallZoom';

type Point = Readonly<{ x: number; y: number }>;

/** A pinch to twice as wide moves this many walls (times ln 2) */
const PULL = 1.2;

const spread = (points: ReadonlyMap<number, Point>) => {
  const [a, b] = [...points.values()];
  return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
};

/**
 * Two fingers on the wall zoom it, as the slider does: apart to a shorter
 * wall, together to a longer one, and it settles on the nearest.
 */
export default function useWallPinch(
  zoom: WallZoom,
  onStart: () => void,
  onWarm: () => void,
) {
  const points = useRef(new Map<number, Point>());
  const pinch = useRef<Readonly<{ from: number; width: number }> | null>(null);

  const zoomed = ({ from, width }: Readonly<{ from: number; width: number }>) =>
    from - Math.log(spread(points.current) / width) * PULL;

  const end = (event: PointerEvent) => {
    const current = pinch.current;
    if (current && points.current.has(event.pointerId)) {
      pinch.current = null;
      zoom.settle(zoomed(current), 0);
    }
    points.current.delete(event.pointerId);
  };

  return {
    onPointerCancel: end,
    onPointerDown: (event: PointerEvent) => {
      if (event.pointerType !== 'touch') {
        return;
      }
      points.current.set(event.pointerId, {
        x: event.clientX,
        y: event.clientY,
      });
      const width = spread(points.current);
      if (points.current.size === 2 && width > 0) {
        onWarm();
        onStart();
        pinch.current = { from: zoom.hold(), width };
      }
    },
    onPointerLeave: end,
    onPointerMove: (event: PointerEvent) => {
      if (!points.current.has(event.pointerId)) {
        return;
      }
      points.current.set(event.pointerId, {
        x: event.clientX,
        y: event.clientY,
      });
      if (pinch.current) {
        zoom.put(zoomed(pinch.current));
      }
    },
    onPointerUp: end,
  };
}
