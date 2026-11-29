'use client';

import { type FocusEvent, type ReactNode, useCallback, useState } from 'react';
import RowScrollRestore from '@/components/ui/row/RowScrollRestore';
import cn from '@/lib/cn';
import scrollBehavior from '@/lib/media/scrollBehavior';

import PickBacking, { STAGE_EASE } from './PickBacking';
import { PICK_ALONE, PICK_BOX, PICK_FLOW, PICK_WIDTH } from './pickRow';

type Pick = Readonly<{
  /** The pick's backdrop, blurred under the card (rendered by the server) */
  ambient: ReactNode;
  card: ReactNode;
  id: number;
}>;

/** Snap-x like every row, above its backing (`PickBacking`) */
const RAIL = cn(
  PICK_FLOW,
  'relative z-1 snap-x snap-mandatory overflow-x-auto overscroll-x-contain scrollbar-none max-md:scroll-px-gutter',
);

/**
 * The others are dimmed; a focused one isn't, even before it has scrolled in.
 * The `li` stands in for the switcher's old stage, so the card is unchanged;
 * the stage's shadow is drawn behind the rail, which would clip it.
 */
const CARD = cn(
  PICK_BOX,
  `snap-start bg-ground-deep transition-opacity duration-450 ${STAGE_EASE} data-[in-view=false]:opacity-55 data-[in-view=false]:focus-within:opacity-100`,
);

/**
 * Two cards can't both be this far in (the peek is under 10% of a card), so
 * the one past it is the card in view; between two, the last one stays
 */
const IN_VIEW = 0.6;

/**
 * From your circle's picks as a row: one card in view, the next peeking and
 * dimmed. Each card arrives rendered by the server; this island only follows
 * which one is in view (an IntersectionObserver on the rail, no scroll
 * handler) and scrolls a dimmed card in when it takes focus. The header's
 * arrows (`RowArrows`) page it by a card, touch swipes it.
 */
export default function PickStage({
  picks,
  railId,
}: Readonly<{ picks: ReadonlyArray<Pick>; railId: string }>) {
  const [active, setActive] = useState(0);
  const watch = useCallback((rail: HTMLUListElement | null) => {
    if (!rail) {
      return;
    }
    const cards = Array.from(rail.children);
    const observer = new IntersectionObserver(
      (entries) => {
        const inView = entries.find(
          (entry) => entry.intersectionRatio >= IN_VIEW,
        );
        if (inView) {
          setActive(cards.indexOf(inView.target));
        }
      },
      { root: rail, threshold: IN_VIEW },
    );
    for (const card of cards) {
      observer.observe(card);
    }
    return () => observer.disconnect();
  }, []);
  const bringIn = useCallback(
    (event: FocusEvent<HTMLUListElement>) => {
      // the card's own `li`, never a list inside the card
      const card = (event.target as Element).closest<HTMLElement>(
        'li[data-in-view]',
      );
      const index = Array.from(event.currentTarget.children).indexOf(
        card as Element,
      );
      if (card && index !== active) {
        card.scrollIntoView({
          behavior: scrollBehavior(),
          block: 'nearest',
          inline: 'start',
        });
      }
    },
    [active],
  );
  const width = picks.length > 1 ? PICK_WIDTH : PICK_ALONE;
  const cardClass = cn(CARD, width);
  // a new set of picks is a new rail: observed afresh, from its start
  const set = picks.map((pick) => pick.id).join();
  return (
    <div className="relative flex flex-col" key={set}>
      <PickBacking active={active} picks={picks} />
      <ul
        className={RAIL}
        id={railId}
        onFocus={bringIn}
        ref={watch}
        role="list"
      >
        {picks.map((pick, index) => {
          const inView = index === active;
          return (
            <li className={cardClass} data-in-view={inView} key={pick.id}>
              {pick.card}
            </li>
          );
        })}
      </ul>
      <RowScrollRestore railId={railId} restoreKey={railId} />
    </div>
  );
}
