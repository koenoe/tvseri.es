'use client';

import * as m from 'motion/react-m';
import { type ReactNode, useState } from 'react';

import MaxMotion from '@/components/motion/MaxMotion';
import { TEXT_ARRIVAL_GROUP } from '@/components/motion/textArrival';
import { deckSwipe } from '@/components/ui/dots/deckSwipe';
import { dotLabels } from '@/components/ui/dots/dotLabels';
import { stepWithin } from '@/components/ui/dots/dotWindow';
import PageDots from '@/components/ui/dots/PageDots';
import { infoGlyph } from '@/components/ui/icon/glyphs';
import MomentLabel from '@/components/ui/title/MomentLabel';
import cn from '@/lib/cn';
import { FEATURE_TITLE } from '@/lib/home/homeCopy';
import OverlineRow from '../OverlineRow';
import { DECK, DECK_LABEL, DECK_OVERLINE } from './layout';

/** The slides are on the page already: nothing to warm before a press */
const NOTHING_TO_WARM = () => undefined;

/**
 * Did you know's deck: the facts stacked in one place, one shown, its text
 * rising in just behind the picture, as the favourites accordion's does. Hidden
 * facts are inert (out of the tab order). On a phone a sideways swipe moves
 * one fact, stopping at the ends as the dots do (`deckSwipe`). The slides are
 * rendered on the server; this island only holds the index.
 */
export default function FactDeck({
  sentences,
  slides,
  titles,
}: Readonly<{
  /** Each slide's sentence, said aloud when the dots bring it in */
  sentences: ReadonlyArray<string>;
  slides: ReadonlyArray<ReactNode>;
  /** Each fact's show, its dot's name */
  titles: ReadonlyArray<string>;
}>) {
  const [shown, setShown] = useState(0);
  // Empty until a pick: the first fact is read with the page, not twice
  const [announced, setAnnounced] = useState('');
  const show = (index: number) => {
    setShown(index);
    setAnnounced(sentences[index] ?? '');
  };
  const labels = dotLabels(titles);
  const swipe = deckSwipe((step) => {
    const next = stepWithin(shown, step, slides.length);
    if (next !== shown) {
      show(next);
    }
  });
  const label = (
    <MomentLabel
      className={DECK_LABEL}
      glyph={infoGlyph}
      title={FEATURE_TITLE['did-you-know']}
    />
  );
  const dots =
    slides.length > 1 ? (
      <PageDots
        current={shown}
        label="Facts"
        labels={labels}
        onIntent={NOTHING_TO_WARM}
        onSelect={show}
        tipAlign="end"
        tipSide="below"
        titles={titles}
      />
    ) : null;
  // The swipe is a pan gesture: domMax (MaxMotion)
  return (
    <MaxMotion>
      <m.section
        aria-label={FEATURE_TITLE['did-you-know']}
        className={DECK}
        {...swipe}
      >
        <OverlineRow className={DECK_OVERLINE} dots={dots} label={label} />
        {/* A region that is always there: one that appears with its text is
            not reliably announced */}
        <p aria-live="polite" className="sr-only">
          {announced}
        </p>
        {slides.map((slide, index) => {
          const on = index === shown;
          const off = !on;
          // `data-shown`: the slide's text arrives behind the picture
          // (`TEXT_ARRIVAL`)
          const layer = cn(
            TEXT_ARRIVAL_GROUP,
            '[grid-area:1/1] transition-opacity duration-500',
            on ? 'opacity-100' : 'opacity-0',
          );
          return (
            <div
              aria-hidden={off}
              className={layer}
              data-shown={on}
              inert={off}
              key={index}
            >
              {slide}
            </div>
          );
        })}
      </m.section>
    </MaxMotion>
  );
}
