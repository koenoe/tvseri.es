import { type MouseEvent, type PointerEvent, useRef, useState } from 'react';

import { ROW_PAD_PX } from './dotStyles';
import { nearestDot, scrubTo, slotStart } from './dotWindow';

/** Movement before a press becomes a scrub (a tap stays a tap) */
const SLOP = 6;

type Press = {
  last: number;
  /** The pointer it follows: a second finger never moves or ends the scrub */
  pointerId: number;
  scrubbing: boolean;
  start: number;
  x: number;
};

type Options = Readonly<{
  count: number;
  current: number;
  /** the window's first dot (`dotWindow`) */
  first: number;
  onIntent: (index: number) => void;
  onPressCurrent: (() => void) | undefined;
  onSelect: (index: number) => void;
  sizes: ReadonlyArray<number>;
}>;

/**
 * The row's pointer, UIPageControl's: a press goes to the dot nearest it
 * (on the pill, `onPressCurrent`); a drag along the row scrubs, a dot per
 * pitch, and swallows the click it ends with (one finger: a second one
 * joining is ignored); a fine pointer's hover names
 * (`hover`, for the tip) and warms the dot under it. React state changes
 * only when the hovered dot does. An activation without a pointer (a
 * screen reader's double tap, `detail` 0) presses the pill.
 */
export default function useDotsPointer({
  count,
  current,
  first,
  onIntent,
  onPressCurrent,
  onSelect,
  sizes,
}: Options) {
  const [hover, setHover] = useState<number | null>(null);
  const press = useRef<Press | null>(null);
  const scrubbed = useRef(false);

  /** The press `event` belongs to, if any: another finger's events are not its */
  const pressOf = (event: PointerEvent) =>
    press.current?.pointerId === event.pointerId ? press.current : null;

  /** The dot nearest a pointer, on the row's final layout (not mid-slide) */
  const dotAt = (event: MouseEvent<HTMLElement>) => {
    const left = event.currentTarget.getBoundingClientRect().left;
    const x = event.clientX - left - ROW_PAD_PX + slotStart(first, current);
    return nearestDot(x, current, sizes);
  };

  return {
    hover,
    onClick: (event: MouseEvent<HTMLElement>) => {
      if (scrubbed.current) {
        scrubbed.current = false;
        return;
      }
      const index = event.detail === 0 ? current : dotAt(event);
      if (index === current) {
        onPressCurrent?.();
      } else {
        onSelect(index);
      }
    },
    onPointerCancel: (event: PointerEvent) => {
      if (pressOf(event)) {
        press.current = null;
      }
    },
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      if (!event.isPrimary) {
        return;
      }
      scrubbed.current = false;
      press.current =
        event.button === 0
          ? {
              last: current,
              pointerId: event.pointerId,
              scrubbing: false,
              start: current,
              x: event.clientX,
            }
          : null;
    },
    onPointerLeave: () => setHover(null),
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      if (event.pointerType !== 'touch') {
        const index = dotAt(event);
        if (index !== hover) {
          setHover(index);
          onIntent(index);
        }
      }
      const held = pressOf(event);
      if (!held) {
        return;
      }
      const dx = event.clientX - held.x;
      if (!held.scrubbing && Math.abs(dx) < SLOP) {
        return;
      }
      if (!held.scrubbing) {
        held.scrubbing = true;
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          // the pointer is gone (or synthetic): the scrub goes on uncaptured
        }
      }
      const index = scrubTo(held.start, dx, count);
      if (index !== held.last) {
        held.last = index;
        onSelect(index);
      }
    },
    onPointerUp: (event: PointerEvent) => {
      // a wobbly tap that never left its dot is still a press
      const held = pressOf(event);
      if (!held) {
        return;
      }
      scrubbed.current = held.last !== held.start;
      press.current = null;
    },
  };
}
