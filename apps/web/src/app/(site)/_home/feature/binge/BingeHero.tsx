'use client';

import { AnimatePresence } from 'motion/react';
import { Fragment, useState } from 'react';

import FoldPresence from '@/components/motion/FoldPresence';

import PageSlide, { PAGE_HEAD } from '@/components/motion/PageSlide';
import cn from '@/lib/cn';

import {
  BINGE_HERO,
  BINGE_HERO_DATE,
  BINGE_HERO_DOT,
  BINGE_HERO_FACTS,
  BINGE_HERO_FAR,
  BINGE_HERO_KICKER,
  BINGE_HERO_ROLL,
  DONE_LABEL,
} from './layout';
import type { BingePlan } from './plan';

const PENDING_DATE = cn(BINGE_HERO_DATE, 'invisible');

/**
 * Which way the date rolls: up to a later day, down to an earlier one
 * (state adjusted while rendering, React's pattern for it, so no effect)
 */
function useRollDirection(day: string): number {
  const [seen, setSeen] = useState({ day, direction: 1 });
  if (seen.day === day) {
    return seen.direction;
  }
  const direction = day > seen.day ? 1 : -1;
  setSeen({ day, direction });
  return direction;
}

/**
 * "1h 39m a night · weekends · 47 nights": the dots drawn, a comma read;
 * a narrow screen wraps it between facts, never inside one
 */
function Facts({ facts }: Readonly<{ facts: ReadonlyArray<string> }>) {
  return (
    <p className={BINGE_HERO_FACTS}>
      {facts.map((fact, index) => (
        <Fragment key={fact}>
          {/* the dot ends a line a narrow screen breaks, never starts one */}
          {index > 0 ? (
            <>
              <span className="sr-only">,</span>
              {'\u00a0'}
              <span aria-hidden className={BINGE_HERO_DOT}>
                ·
              </span>{' '}
            </>
          ) : null}
          <span className="whitespace-nowrap">{fact}</span>
        </Fragment>
      ))}
    </p>
  );
}

/**
 * The hero: "All done", the date big (it rolls up to a later day and down
 * to an earlier one, as the calendar's month does), how far off on a long
 * plan, then the plan's facts. Before the viewer's day is known the date
 * keeps its place unseen, and nothing rolls when it arrives.
 */
export default function BingeHero({
  dated,
  facts,
  plan,
}: Readonly<{
  dated: boolean;
  facts: ReadonlyArray<string>;
  plan: BingePlan;
}>) {
  const direction = useRollDirection(plan.finishDay);
  const far = cn(BINGE_HERO_FAR, !dated && 'invisible');
  return (
    <div className={BINGE_HERO}>
      <span className={BINGE_HERO_KICKER}>{DONE_LABEL}</span>
      {dated ? (
        <div aria-live="polite" className={BINGE_HERO_ROLL}>
          <PageSlide
            direction={direction}
            pageKey={plan.finishDay}
            variants={PAGE_HEAD}
          >
            <b className={BINGE_HERO_DATE}>{plan.finish}</b>
          </PageSlide>
        </div>
      ) : (
        <b className={PENDING_DATE}>{plan.finish}</b>
      )}
      {/* folds in and out, so a switch below doesn't jump under the thumb */}
      <AnimatePresence initial={false}>
        {plan.fromTonight ? (
          <FoldPresence key="far">
            <p className={far}>{plan.fromTonight}</p>
          </FoldPresence>
        ) : null}
      </AnimatePresence>
      <Facts facts={facts} />
    </div>
  );
}
