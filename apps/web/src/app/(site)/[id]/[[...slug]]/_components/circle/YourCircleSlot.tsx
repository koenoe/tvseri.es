import { Suspense } from 'react';

import { getViewerCircle } from '../../_data/viewerCircle';
import CircleHintSync from './CircleHintSync';
import { CIRCLE_BOXES, type CircleVariant, HAIRLINE } from './circleBoxes';
import YourCircleGhost from './YourCircleGhost';
import YourCircleRow from './YourCircleRow';

type Props = Readonly<{ seriesId: number; variant: CircleVariant }>;

/**
 * The read, in either place. A visitor: nothing. A circle that couldn't be
 * read (none built yet, or a failure): nothing, and the line's place asks
 * for the hint again (which builds the circle) without correcting it. Else
 * the line's place puts the hint right for this show; the card's adds its
 * hairline.
 */
async function CircleHole({ seriesId, variant }: Props) {
  const circle = await getViewerCircle(seriesId);
  if (!circle) {
    return null;
  }
  const sync = variant === 'line';
  if ('unavailable' in circle) {
    return sync ? <CircleHintSync has={null} seriesId={seriesId} /> : null;
  }
  const { people } = circle;
  const has = people.length > 0;
  const name = `circle-${variant}`;
  return (
    <div data-slot={name}>
      {variant === 'card' && has ? (
        <div aria-hidden="true" className={HAIRLINE} />
      ) : null}
      <YourCircleRow people={people} variant={variant} />
      {sync ? <CircleHintSync has={has} seriesId={seriesId} /> : null}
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
export default function YourCircleSlot({ seriesId, variant }: Props) {
  return (
    <div className={CIRCLE_BOXES[variant].slot}>
      <Suspense fallback={<YourCircleGhost variant={variant} />}>
        <CircleHole seriesId={seriesId} variant={variant} />
      </Suspense>
    </div>
  );
}
