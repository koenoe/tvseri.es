'use client';

import * as m from 'motion/react-m';
import {
  type PointerEvent,
  type ReactNode,
  useCallback,
  useRef,
  useState,
} from 'react';

import MaxMotion from '@/components/motion/MaxMotion';
import { textArrival } from '@/components/motion/textArrival';
import { deckSwipe } from '@/components/ui/dots/deckSwipe';
import { stepWithin } from '@/components/ui/dots/dotWindow';
import cn from '@/lib/cn';
import OverlineRow from '../feature/OverlineRow';
import useWarmSet from '../toy/useWarmSet';
import CountdownBackdrop from './CountdownBackdrop';
import CountdownDots, { type CountdownDot } from './CountdownDots';
import {
  COUNTDOWN_CARD,
  COUNTDOWN_FOOT,
  COUNTDOWN_OVERLINE,
} from './countdownLayout';

export type CountdownSlide = Readonly<{
  backdrop: string;
  body: ReactNode;
  /** The API's `backdropColor` ('#000000' when unknown) */
  color: string;
  /** the show's id */
  key: number;
  dot: CountdownDot;
}>;

/** Only the first backdrop is there from the start */
const FIRST: ReadonlyArray<number> = [0];

/**
 * The pressed dot (`target`), the premiere on show (`shown`: the target
 * once its backdrop is decoded) and the backdrops mounted so far (`warm`).
 */
function useCountdownChoice(count: number) {
  const [target, setTarget] = useState(0);
  const [shown, setShown] = useState(0);
  const [warm, addWarm] = useWarmSet(FIRST);
  const ready = useRef<Set<number>>(new Set(FIRST));
  const latest = useRef(0);

  const choose = useCallback(
    (index: number) => {
      latest.current = index;
      setTarget(index);
      addWarm(index);
      if (ready.current.has(index)) {
        setShown(index);
      }
    },
    [addWarm],
  );

  const loaded = useCallback((index: number) => {
    ready.current.add(index);
    if (latest.current === index) {
      setShown(index);
    }
  }, []);

  const warmAll = useCallback(() => {
    addWarm(...Array.from({ length: count }, (_, index) => index));
  }, [addWarm, count]);

  return { choose, loaded, shown, target, warm, warmAll };
}

/**
 * A dot is pressed at once; the card crossfades to it once its backdrop is
 * decoded (until then the old one stays, so a fade never lands on an empty
 * layer). The incoming backdrop fades in on top while the outgoing one waits
 * under it, then goes, so the card's ground never shows through; the foreground
 * arrives behind it, rising 6px 150ms later, as the favourites accordion's text
 * does. Only the shown layer is opaque, so quick switching settles on the last
 * choice. On a phone a sideways swipe on the card picks the next or previous
 * premiere, stopping at the ends as the dots do (`deckSwipe`); a touch mounts
 * the other backdrops first, as approaching the dots does. The card is drawn
 * here, so the swipe covers it whole.
 */
export default function CountdownSwitch({
  label,
  open,
  slides,
}: Readonly<{
  /** The card's label (`MomentLabel`), over the premieres */
  label: ReactNode;
  /** "Open" for the day's only premiere, which has no dots */
  open: ReactNode;
  slides: ReadonlyArray<CountdownSlide>;
}>) {
  const { choose, loaded, shown, target, warm, warmAll } = useCountdownChoice(
    slides.length,
  );
  const dots = slides.map((slide) => slide.dot);
  const swipe = deckSwipe((step) => {
    const next = stepWithin(target, step, slides.length);
    if (next !== target) {
      choose(next);
    }
  });
  const touch = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'touch') {
      warmAll();
    }
  };
  const pager =
    slides.length > 1 ? (
      <CountdownDots
        current={target}
        dots={dots}
        onChoose={choose}
        onWarm={warmAll}
      />
    ) : null;
  // The swipe is a pan gesture: domMax (MaxMotion)
  return (
    <MaxMotion>
      <m.div className={COUNTDOWN_CARD} onPointerDown={touch} {...swipe}>
        {slides.map((slide, index) => {
          const on = index === shown;
          return warm.has(index) ? (
            <CountdownBackdrop
              backdrop={slide.backdrop}
              color={slide.color}
              index={index}
              key={slide.key}
              on={on}
              onLoaded={loaded}
            />
          ) : null;
        })}
        {slides.map((slide, index) => {
          const on = index === shown;
          const off = !on;
          // the foreground arrives behind its backdrop (`textArrival`)
          const layer = cn(
            'absolute inset-0 z-2',
            textArrival(on),
            off && 'pointer-events-none',
          );
          return (
            <div
              aria-hidden={off}
              className={layer}
              data-countdown-body={index}
              inert={off}
              key={slide.key}
            >
              {slide.body}
            </div>
          );
        })}
        {slides.length > 1 ? null : (
          <div className={COUNTDOWN_FOOT}>{open}</div>
        )}
        <OverlineRow
          className={COUNTDOWN_OVERLINE}
          dots={pager}
          label={label}
        />
      </m.div>
    </MaxMotion>
  );
}
