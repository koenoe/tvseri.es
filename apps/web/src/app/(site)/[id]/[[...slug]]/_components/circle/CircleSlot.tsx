import { Suspense } from 'react';

import { getViewerCircle } from '../../_data/viewerCircle';
import CircleGhost from './CircleGhost';
import CircleHintSync from './CircleHintSync';
import CircleRow from './CircleRow';
import { CIRCLE_BOXES, type CircleVariant, HAIRLINE } from './circleBoxes';

type Props = Readonly<{ seriesId: number; variant: CircleVariant }>;

/**
 * The read, in either place. A visitor, or a circle that couldn't be read
 * in time: nothing, and the hint is left as it was. The line's place (on
 * every page with a circle hint or not) puts the hint right for the next
 * show page; the card's adds its hairline.
 */
async function CircleHole({ seriesId, variant }: Props) {
  const circle = await getViewerCircle(seriesId);
  if (!circle || 'unavailable' in circle) {
    return null;
  }
  const { people } = circle;
  const has = people.length > 0;
  return (
    <div data-slot={`circle-${variant}`}>
      {variant === 'card' && has ? (
        <div aria-hidden="true" className={HAIRLINE} />
      ) : null}
      <CircleRow people={people} variant={variant} />
      {variant === 'line' ? (
        <CircleHintSync has={has} seriesId={seriesId} />
      ) : null}
    </div>
  );
}

/**
 * Your circle's place: in the Seen-before card (`card`) or at the top of
 * the prompt's slot where no card shows (`line`). Reserved before the first
 * paint by the circle hint, at its size for the whole load: an empty circle
 * leaves it blank, a circle the hint didn't know waits for the next visit.
 * A Suspense hole (reads the session; a visitor makes no read).
 */
export default function CircleSlot({ seriesId, variant }: Props) {
  return (
    <div className={CIRCLE_BOXES[variant].slot}>
      <Suspense fallback={<CircleGhost variant={variant} />}>
        <CircleHole seriesId={seriesId} variant={variant} />
      </Suspense>
    </div>
  );
}
