'use client';

import { useReducedMotion } from 'motion/react';
import * as m from 'motion/react-m';
import { type CSSProperties, type ReactNode, useState } from 'react';

import { EASE_OUT } from '@/components/motion/ease';
import { HERO_SPRING } from '@/components/motion/springs';
import type { AppBrand } from '@/lib/connections/services';
import type { Arrival } from './arrival';
import { usePassDrawn, useWalletSlot } from './WalletContext';

/** "Pass issued" (`passes-spec` §3): up from 40 below, .96 to full, on `hero` */
const ISSUED_FROM = { opacity: 0, scale: 0.96, y: 40 } as const;
const ISSUED = { opacity: 1, scale: 1, y: 0 } as const;
/** Reduced motion: it fades in where it lands, no rise, no light */
const FADED_FROM = { opacity: 0 } as const;
const FADE_IN = { duration: 0.22, ease: EASE_OUT } as const;

/** Issues that have risen: a pass drawn again (its slot streamed anew) stays */
const risen = new WeakSet<Arrival>();

/**
 * A pass's place in the stack (`pass.css`), the real pass's and its ghost's
 * alike, so the ghost holds exactly the place the pass takes. `passFlight`
 * moves this box; the pass just issued rises into it with a light across
 * its face, once per issue (on the box inside, so the two moves never share
 * a transform). Outside a wallet it is a plain box.
 */
export default function PassPlace({
  children,
  ghost = false,
  id,
}: Readonly<{
  children: ReactNode;
  /** A ghost holds the place; only the pass rises into it */
  ghost?: boolean;
  id: AppBrand;
}>) {
  const slot = useWalletSlot(id);
  usePassDrawn(ghost);
  const arrival = ghost ? null : (slot?.arrival ?? null);
  // Decided as it mounts: a pass already drawn never rises again
  const [rising] = useState(() => arrival !== null && !risen.has(arrival));
  // `data-on` after the first commit is the flight's
  const [on] = useState(slot?.open === true);
  const reduced = useReducedMotion() === true;
  const [lit, setLit] = useState(rising && !reduced);
  const settle = () => setLit(false);
  const mark =
    rising && arrival
      ? () => {
          risen.add(arrival);
        }
      : undefined;
  const initial = rising ? (reduced ? FADED_FROM : ISSUED_FROM) : false;
  const style = slot
    ? ({ '--wallet-at': slot.at } as CSSProperties)
    : undefined;
  return (
    <div
      className="relative"
      data-last={slot?.last ? '' : undefined}
      data-on={on ? '' : undefined}
      data-wallet-pass={slot ? id : undefined}
      style={style}
      // The flight keeps the passes under one a link opened out of Tab's way
      // (`inert`), and one whose own boundary hydrates after that has it
      suppressHydrationWarning
    >
      <m.div
        animate={ISSUED}
        className="relative"
        initial={initial}
        ref={mark}
        transition={reduced ? FADE_IN : HERO_SPRING}
      >
        {children}
        {lit ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden rounded-[22px]"
          >
            <i
              className="pass-light absolute inset-y-[-20%] left-0 w-[45%]"
              data-pass-light=""
              onAnimationEnd={settle}
            />
          </span>
        ) : null}
      </m.div>
    </div>
  );
}
