'use client';

import { formatDuration, plural } from '@tvseri.es/utils';
import { useId, useMemo, useState } from 'react';

import ButtonLink from '@/components/ui/button/ButtonLink';
import {
  arrowRightGlyph,
  variantHourglassGlyph,
} from '@/components/ui/icon/glyphs';
import MomentLabel from '@/components/ui/title/MomentLabel';
import showPath from '@/lib/routing/showPath';
import { useLocalDay } from '@/lib/viewer/useLocalDay';
import { FEATURE_TITLE } from '../../homeCopy';

import BingeControls from './BingeControls';
import BingeHead from './BingeHead';
import BingeHero from './BingeHero';
import BingeLadder from './BingeLadder';
import type { BingeChoice } from './choices';
import {
  BINGE_CARD,
  BINGE_INTRO,
  BINGE_OPEN,
  DEFAULT_MODE,
  DEFAULT_PER_NIGHT,
} from './layout';
import {
  landingLabel,
  NIGHTS_OPTIONS,
  type NightsMode,
  PER_NIGHT_OPTIONS,
  type PerNight,
  planBinge,
} from './plan';

/**
 * Any day stands in until the viewer's is known: with Every night (the only
 * mode before a click) the plan's shape doesn't depend on the day, only its
 * dates, which wait for the real day.
 */
const STAND_IN_DAY = '2026-11-11';

/**
 * The Binge calculator: the day's show, when you'd be done with it at your
 * pace (the date is the hero), and when each season is done on the way
 * (the season ladder). Another show steps through the day's shows; Each
 * night and Nights change the pace. Headed by its label inside the card,
 * no title above. The only client island of the feature of the day.
 */
export default function BingeCalculator({
  choices,
  today: fixedToday,
}: Readonly<{
  choices: ReadonlyArray<BingeChoice>;
  /** A fixed `YYYY-MM-DD` (the dev preview); the page uses the viewer's */
  today?: string;
}>) {
  const labelId = useId();
  const [selected, setSelected] = useState(0);
  const [perNight, setPerNight] = useState<PerNight>(DEFAULT_PER_NIGHT);
  const [mode, setMode] = useState<NightsMode>(DEFAULT_MODE);
  const viewerToday = useLocalDay();
  const today = fixedToday ?? viewerToday;
  const day = today ?? STAND_IN_DAY;
  const choice = choices[selected] ?? choices[0];
  const seasons = choice?.seasons;
  const plan = useMemo(
    () => planBinge({ mode, perNight, seasons: seasons ?? [], today: day }),
    [day, mode, perNight, seasons],
  );
  const landings = useMemo(
    () =>
      PER_NIGHT_OPTIONS.map((count) =>
        landingLabel({
          mode,
          perNight: count,
          seasons: seasons ?? [],
          today: day,
        }),
      ),
    [day, mode, seasons],
  );
  if (!choice) {
    return null;
  }

  const dated = today !== null;
  const nextIndex = (selected + 1) % choices.length;
  const next = choices.length > 1 ? (choices[nextIndex] ?? null) : null;
  const showNext = () => setSelected(nextIndex);
  const words = NIGHTS_OPTIONS.find((option) => option.mode === mode)?.words;
  const facts = [
    `${formatDuration(perNight * choice.runtime)} a night`,
    words ?? '',
    plural(plan.nights, 'night'),
  ];
  const href = showPath(choice.id, choice.slug);
  const open = `Open ${choice.title}`;
  return (
    <section aria-labelledby={labelId} className={BINGE_CARD}>
      <div className={BINGE_INTRO}>
        <MomentLabel
          glyph={variantHourglassGlyph}
          id={labelId}
          title={FEATURE_TITLE.binge}
        />
        <BingeHead choice={choice} next={next} onNext={showNext} />
      </div>
      <BingeHero dated={dated} facts={facts} plan={plan} />
      <BingeLadder dated={dated} plan={plan} seasons={choice.seasons} />
      <BingeControls
        landings={dated ? landings : null}
        mode={mode}
        onMode={setMode}
        onPerNight={setPerNight}
        perNight={perNight}
      />
      <ButtonLink className={BINGE_OPEN} href={href} icon={arrowRightGlyph}>
        {open}
      </ButtonLink>
    </section>
  );
}
