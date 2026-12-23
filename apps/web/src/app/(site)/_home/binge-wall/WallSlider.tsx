import type { KeyboardEvent } from 'react';

import { SLIDER, SLIDER_KNOB } from './layout';
import SliderFace, { type WallNames } from './SliderFace';
import useSliderDrag from './useSliderDrag';
import type { WallZoom } from './useWallZoom';
import { wallForKey } from './zoomSteps';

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
  const drag = useSliderDrag({ last, onMove, onWarm, zoom });
  const inView = names[zoom.level]?.long;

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
      aria-valuetext={inView}
      className={SLIDER}
      onFocus={onWarm}
      onKeyDown={onKeyDown}
      onPointerEnter={onWarm}
      role="slider"
      tabIndex={0}
      {...drag}
    >
      <SliderFace level={zoom.level} names={names}>
        <span className={SLIDER_KNOB} />
      </SliderFace>
    </div>
  );
}
