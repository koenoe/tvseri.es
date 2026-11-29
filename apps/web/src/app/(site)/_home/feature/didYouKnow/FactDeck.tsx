'use client';

import { type ReactNode, useState } from 'react';

import { TEXT_ARRIVAL_GROUP } from '@/components/motion/textArrival';
import { dotLabels } from '@/components/ui/dots/dotLabels';
import PageDots from '@/components/ui/dots/PageDots';
import { infoGlyph } from '@/components/ui/icon/glyphs';
import cn from '@/lib/cn';

import MomentLabel from '../../MomentLabel';
import { FEATURE_TITLE } from '../../moments';
import { DECK, DECK_DOTS, DECK_LABEL, DECK_LABEL_ID } from './layout';

/** The slides are on the page already: nothing to warm before a press */
const NOTHING_TO_WARM = () => undefined;

/**
 * Did you know's deck, its label top left: the
 * facts stacked in one place, one shown, cross-fading (opacity, 0.5s) to the
 * one picked on the dots (`PageDots`, solid: nothing counts down; the deck's
 * only control), its text rising in just behind the picture, as the
 * favourites accordion's does. Hidden facts are
 * inert (out of the tab order). The slides are rendered on the server; this
 * island only holds the index.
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
  return (
    <section aria-labelledby={DECK_LABEL_ID} className={DECK}>
      <MomentLabel
        className={DECK_LABEL}
        glyph={infoGlyph}
        id={DECK_LABEL_ID}
        title={FEATURE_TITLE['did-you-know']}
      />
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
          '[grid-area:1/1] transition-opacity duration-500 ease-[ease]',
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
      {slides.length > 1 ? (
        <div className={DECK_DOTS}>
          <PageDots
            current={shown}
            label="Facts"
            labels={labels}
            onIntent={NOTHING_TO_WARM}
            onSelect={show}
            tipAlign="start-until-lg"
            titles={titles}
          />
        </div>
      ) : null}
    </section>
  );
}
