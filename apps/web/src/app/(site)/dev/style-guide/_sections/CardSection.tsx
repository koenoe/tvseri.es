import {
  CARD_GAP,
  CARD_KICKER,
  CARD_PAD,
  CARD_SURFACE,
  CARD_TITLE,
} from '@/components/ui/card/cardStyles';
import cn from '@/lib/cn';

import Section from './Section';
import { Specimen } from './Specimen';

const CARD = cn(
  'flex w-full max-w-120 flex-col',
  CARD_SURFACE,
  CARD_PAD,
  CARD_GAP,
);

/** The one card: the surface, its padding, and the header's kicker and title (static). */
export default function CardSection() {
  return (
    <Section
      id="cards"
      source="Settings, the landings' cards and Discover's Essentials and Go deeper"
      title="Card"
    >
      <Specimen
        className="block"
        label="A card: 16px radius, 20px padding on a phone and 24px from md, 16px under the header"
        note="cardStyles CARD_SURFACE, CARD_PAD, CARD_GAP, CARD_KICKER, CARD_TITLE"
      >
        <div className={CARD}>
          <div className="flex flex-col gap-2">
            <span className={CARD_KICKER}>
              Today’s network, a different one each day
            </span>
            <h3 className={CARD_TITLE}>Essentials</h3>
          </div>
          <p className="text-body-sm text-white/60">
            The body sits 16px under the header, whatever the card holds.
          </p>
        </div>
      </Specimen>
    </Section>
  );
}
