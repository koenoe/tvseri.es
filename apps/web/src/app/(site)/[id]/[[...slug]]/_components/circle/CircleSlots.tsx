import { Suspense } from 'react';

import { getViewerCircle } from '../../_data/viewerCircle';
import CircleCardRow from './CircleCardRow';
import { CircleCardGhost, CircleLineGhost } from './CircleGhosts';
import CircleHintSync from './CircleHintSync';
import CircleLine from './CircleLine';
import { CARD_SLOT, HAIRLINE, LINE_SLOT } from './circleBoxes';

/** The line: the people, then the next show page's hint (once, here) */
async function CircleLineHole({ seriesId }: Readonly<{ seriesId: number }>) {
  const circle = await getViewerCircle(seriesId);
  if (!circle) {
    return null;
  }
  const has = circle.people.length > 0;
  return (
    <div data-slot="circle-line">
      <CircleLine people={circle.people} />
      <CircleHintSync has={has} seriesId={seriesId} />
    </div>
  );
}

/**
 * Your circle's line at the top of the prompt's slot, where no
 * Seen-before card shows. Reserved before the first paint by the circle
 * hint (`circle-line`), at its size for the whole load: an empty circle
 * leaves it blank, a circle the hint didn't know waits for the next visit.
 * A Suspense hole (reads the session; a visitor makes no read).
 */
export function CircleLineSlot({ seriesId }: Readonly<{ seriesId: number }>) {
  return (
    <div className={LINE_SLOT}>
      <Suspense fallback={<CircleLineGhost />}>
        <CircleLineHole seriesId={seriesId} />
      </Suspense>
    </div>
  );
}

/** The card's part: its hairline and row; an empty circle leaves the slot blank, hairline too */
async function CircleCardHole({ seriesId }: Readonly<{ seriesId: number }>) {
  const circle = await getViewerCircle(seriesId);
  if (!circle || circle.people.length === 0) {
    return null;
  }
  return (
    <div data-slot="circle-card">
      <div aria-hidden="true" className={HAIRLINE} />
      <CircleCardRow people={circle.people} />
    </div>
  );
}

/**
 * Your circle inside the Seen-before card, under a hairline, while the
 * card shows; reserved by the circle hint (`circle-card`) as the line is.
 */
export function CircleCardSlot({ seriesId }: Readonly<{ seriesId: number }>) {
  return (
    <div className={CARD_SLOT}>
      <Suspense fallback={<CircleCardGhost />}>
        <CircleCardHole seriesId={seriesId} />
      </Suspense>
    </div>
  );
}
