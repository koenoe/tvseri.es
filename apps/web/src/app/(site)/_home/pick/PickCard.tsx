'use client';

import { PAGE_COLUMN } from '@/components/ui/page/pageColumn';
import { HOME_TITLE } from '@/lib/home/homeCopy';
import type { ControlStatesRead } from '@/lib/marking/controlState';
import { DECK_FRAME, PICK_BODY, PICK_PANEL } from './layout';
import PickDeck, { type PickCardItem } from './PickDeck';
import PickResult from './PickResult';
import { usePickRoll } from './usePickRoll';

/**
 * The Pick one moment, with no visible title or label (`HOME_TITLE['pick-one']` is its
 * accessible name). Desktop: a 400px
 * dark card, the fanned deck left and the result right. Below 1280: one
 * dark card holding the fan, scaled down (`DECK_BOX`) and clipped by the
 * card, and the result centred under it. The fan is about 730px wide and
 * needs the 688px column the page has from 1280 (it may reach into the
 * 48px gap); below 1280 it would run over the result's title and Watchlist
 * (at 1100), so the stacked layout holds until then.
 *
 * The cards are dealt on the server (the page's plan, `rows.ts`): a
 * signed-in viewer only shows new to them. One card: no Roll again.
 */
export default function PickCard({
  cards,
  states,
}: Readonly<{
  cards: ReadonlyArray<PickCardItem>;
  states?: ControlStatesRead;
}>) {
  const { phase, pick, roll, seed } = usePickRoll(cards.length);
  const card = cards[pick];
  if (!card) {
    return null;
  }
  const onRoll = cards.length > 1 ? roll : undefined;
  const rolling = phase !== 'rest';
  return (
    <section
      aria-label={HOME_TITLE['pick-one']}
      className={PAGE_COLUMN}
      data-slot="pick-one"
    >
      <div className={PICK_PANEL}>
        <div className={PICK_BODY}>
          <div className={DECK_FRAME}>
            <PickDeck cards={cards} phase={phase} pick={pick} seed={seed} />
          </div>
          <PickResult
            card={card}
            onRoll={onRoll}
            rolling={rolling}
            states={states}
          />
        </div>
      </div>
    </section>
  );
}
