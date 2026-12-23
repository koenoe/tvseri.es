import { type KeyboardEvent, type PointerEvent, useRef } from 'react';
import { SLIDER, SLIDER_KNOB } from './layout';
import SliderFace, { type WallNames } from './SliderFace';
import type { WallZoom } from './useWallZoom';
import { wallForKey } from './zoomSteps';

/** The rail starts and ends this far in (`SLIDER_RAIL`'s 8px each side) */
const RAIL_INSET = 16;
/** Movement before a press becomes a drag: a tap goes to the wall under it */
const SLOP = 4;
/** A drag's speed is read over its last moments only */
const SPEED_MS = 80;

type Sample = Readonly<{ at: number; x: number }>;
type Press = {
  /** The wall in view when the drag began; null until it is one */
  from: number | null;
  readonly id: number;
  samples: ReadonlyArray<Sample>;
  readonly x: number;
};

/**
 * How long: the wall in view, on a slider with a stop for each. It follows
 * the finger and settles on the nearest, a press on a name goes there, and
 * the keys jump (a held key must not queue up moves). Up and down on touch
 * still scrolls the page.
 */
export default function WallSlider({
  last,
  names,
  onMove,
  onWarm,
  zoom,
}: Readonly<{
  last: number;
  names: ReadonlyArray<WallNames>;
  /** The wall starts to move: whatever lies open over it goes */
  onMove: () => void;
  /** It is about to: every wall's pictures are wanted */
  onWarm: () => void;
  zoom: WallZoom;
}>) {
  const press = useRef<Press | null>(null);

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!event.isPrimary || event.button !== 0) {
      return;
    }
    onWarm();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    press.current = {
      from: null,
      id: event.pointerId,
      samples: [{ at: event.timeStamp, x: event.clientX }],
      x: event.clientX,
    };
  };

  const railOf = (event: PointerEvent<HTMLDivElement>) =>
    event.currentTarget.clientWidth - RAIL_INSET;

  const dragged = (
    event: PointerEvent<HTMLDivElement>,
    from: number,
    startX: number,
  ) => from + ((event.clientX - startX) / railOf(event)) * last;

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const current = press.current;
    if (current?.id !== event.pointerId) {
      return;
    }
    if (current.from === null) {
      if (Math.abs(event.clientX - current.x) < SLOP) {
        return;
      }
      onMove();
      current.from = zoom.hold();
    }
    const at = event.timeStamp;
    current.samples = [
      ...current.samples.filter((sample) => at - sample.at < SPEED_MS),
      { at, x: event.clientX },
    ];
    zoom.put(dragged(event, current.from, current.x));
  };

  /** Walls a second */
  const speedOf = (
    event: PointerEvent<HTMLDivElement>,
    samples: Press['samples'],
  ) => {
    const recent = samples.filter(({ at }) => event.timeStamp - at < SPEED_MS);
    const first = recent[0];
    const newest = recent.at(-1);
    return first && newest && newest.at > first.at
      ? (((newest.x - first.x) / (newest.at - first.at)) * 1000 * last) /
          railOf(event)
      : 0;
  };

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const current = press.current;
    if (current?.id !== event.pointerId) {
      return;
    }
    press.current = null;
    if (current.from === null) {
      const { left } = event.currentTarget.getBoundingClientRect();
      onMove();
      zoom.settle(
        ((event.clientX - left - RAIL_INSET / 2) / railOf(event)) * last,
        0,
      );
      return;
    }
    zoom.settle(
      dragged(event, current.from, current.x),
      speedOf(event, current.samples),
    );
  };

  const onPointerCancel = (event: PointerEvent<HTMLDivElement>) => {
    const current = press.current;
    if (current?.id !== event.pointerId) {
      return;
    }
    press.current = null;
    if (current.from !== null) {
      zoom.settle(zoom.hold(), 0);
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const next = wallForKey(event.key, zoom.level, last);
    if (next === null) {
      return;
    }
    event.preventDefault();
    onWarm();
    onMove();
    zoom.put(next);
  };

  return (
    <div
      aria-label="How long"
      aria-valuemax={last}
      aria-valuemin={0}
      aria-valuenow={zoom.level}
      aria-valuetext={names[zoom.level]?.long}
      className={SLIDER}
      onFocus={onWarm}
      onKeyDown={onKeyDown}
      onPointerCancel={onPointerCancel}
      onPointerDown={onPointerDown}
      onPointerEnter={onWarm}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      role="slider"
      tabIndex={0}
    >
      <SliderFace level={zoom.level} names={names}>
        <span className={SLIDER_KNOB} />
      </SliderFace>
    </div>
  );
}
