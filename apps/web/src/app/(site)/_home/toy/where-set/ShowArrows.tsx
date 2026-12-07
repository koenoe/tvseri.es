'use client';

import {
  chevronLeftGlyph,
  chevronRightGlyph,
} from '@/components/ui/icon/glyphs';
import ArrowButton from '@/components/ui/row/ArrowButton';
import { nextSetIn, previousSetIn } from '@/lib/home/whereSetCopy';
import { DETAIL_ARROWS, DETAIL_BACKING } from './layout';

/**
 * The rows' round arrows on the backdrop, with the "Set in" chip's dark
 * backing so the ring reads on bright art (also on hover and at an end)
 */
const ON_ART = `${DETAIL_BACKING} hover:bg-[rgb(15_20_20/0.7)] aria-disabled:hover:bg-[rgb(15_20_20/0.55)]`;

/**
 * The place's previous and next show, as a row's arrows: at the first or
 * last show the arrow dims and ignores presses but stays focusable (no
 * wrap-around). Hovering or focusing one warms the show it would bring.
 */
export default function ShowArrows({
  controls,
  count,
  onSelect,
  onWarm,
  place,
  step,
}: Readonly<{
  /** the tile's link, whose show they change */
  controls: string;
  count: number;
  onSelect: (step: number) => void;
  onWarm: (step: number) => void;
  place: string;
  step: number;
}>) {
  const previous = step - 1;
  const next = step + 1;
  const atStart = previous < 0;
  const atEnd = next >= count;
  const goBack = () => onSelect(previous);
  const goOn = () => onSelect(next);
  const warmBack = () => onWarm(previous);
  const warmOn = () => onWarm(next);
  const backLabel = previousSetIn(place);
  const onLabel = nextSetIn(place);
  return (
    <div className={DETAIL_ARROWS}>
      <ArrowButton
        className={ON_ART}
        controls={controls}
        disabled={atStart}
        glyph={chevronLeftGlyph}
        label={backLabel}
        onIntent={warmBack}
        onPage={goBack}
        size={32}
      />
      <ArrowButton
        className={ON_ART}
        controls={controls}
        disabled={atEnd}
        glyph={chevronRightGlyph}
        label={onLabel}
        onIntent={warmOn}
        onPage={goOn}
        size={32}
      />
    </div>
  );
}
