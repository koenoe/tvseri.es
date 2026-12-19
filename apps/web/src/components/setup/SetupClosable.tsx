'use client';

import type { AppSetup } from '@tvseri.es/schemas';
import { AnimatePresence, useReducedMotion } from 'motion/react';
import * as m from 'motion/react-m';
import {
  createContext,
  type ReactNode,
  use,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

import { readDisplayUsername } from '@/auth/displayUsername';
import { EASE_OUT } from '@/components/motion/ease';
import { after, slideBelow } from '@/components/motion/slideBelow';
import { showToast } from '@/components/ui/toast/showToast';
import { SAVE_FAILED } from '@/lib/actions/saveFailed';
import { dismissWelcome } from '@/lib/welcome/actions';
import { persistSetupHint, setupHintOf } from '@/lib/welcome/setupHint';

/** The card's × presses this (`SetupCloseButton`) */
const CloseContext = createContext<(() => void) | null>(null);

export const useSetupClose = () => use(CloseContext);

/** `passes-spec` §1.9: it leaves as a row does, and comes back with a rise */
const LEAVE = { opacity: 0, scale: 0.97 } as const;
const RISE_FROM = { opacity: 0, y: 8 } as const;
const HERE = { opacity: 1, scale: 1, y: 0 } as const;
const LEAVE_TIMING = { duration: 0.14, ease: EASE_OUT } as const;
const RISE_TIMING = { duration: 0.24, ease: EASE_OUT } as const;
/** Reduced motion: a crossfade out and back, nothing slides */
const FADE_OUT = { opacity: 0 } as const;
const FADE_OUT_TIMING = { duration: 0.16, ease: EASE_OUT } as const;
const FADE_IN_TIMING = { duration: 0.22, ease: EASE_OUT } as const;

type Shift = Readonly<{
  area: Readonly<{ bottom: number; left: number; right: number }>;
  blocks: ReadonlyArray<HTMLElement>;
  delta: number;
}>;

/** The card's height with the column's gap under it: what closes or opens */
const spanOf = (card: HTMLElement) => {
  const gap = card.parentElement
    ? Number.parseFloat(getComputedStyle(card.parentElement).rowGap) || 0
    : 0;
  return card.getBoundingClientRect().height + gap;
};

const keepHint = (setup: AppSetup | null) =>
  persistSetupHint(readDisplayUsername(document.cookie), setupHintOf(setup));

/**
 * Finish setting up with its close (`passes-spec` §1.9): the × closes setup
 * for good at once (`dismissWelcome`), the card leaving as what's under it
 * slides up on `move`, and a toast offers Undo, which brings the card back
 * as the gap opens. A close or an Undo that didn't save puts the card back as
 * it was and says so.
 * The next visit's first paint follows (`persistSetupHint`).
 */
export default function SetupClosable({
  children,
  className,
  setup,
}: Readonly<{ children: ReactNode; className?: string; setup: AppSetup }>) {
  const [open, setOpen] = useState(true);
  const reduced = useReducedMotion() === true;
  const card = useRef<HTMLDivElement | null>(null);
  const shift = useRef<Shift | null>(null);
  // Brought back by Undo (never the card's first paint): the gap opens
  const returning = useRef(false);
  // A layout effect: what's under the card is read where it now lies,
  // before that paints, and slides from where it was
  useLayoutEffect(() => {
    const pending = shift.current;
    shift.current = null;
    if (open && returning.current && card.current) {
      returning.current = false;
      // Back: the gap opens under it
      const rect = card.current.getBoundingClientRect();
      slideBelow(
        after(card.current),
        { bottom: rect.bottom, left: rect.left, right: rect.right },
        -spanOf(card.current),
        reduced,
      );
      return;
    }
    if (pending) {
      slideBelow(pending.blocks, pending.area, pending.delta, reduced);
    }
  }, [open, reduced]);
  const reopen = useCallback(() => {
    returning.current = true;
    setOpen(true);
    keepHint(setup);
  }, [setup]);
  const leave = useCallback(() => {
    const node = card.current;
    if (node) {
      const rect = node.getBoundingClientRect();
      shift.current = {
        area: { bottom: rect.top, left: rect.left, right: rect.right },
        blocks: after(node),
        delta: spanOf(node),
      };
    }
    setOpen(false);
    keepHint(null);
  }, []);
  const close = useCallback(() => {
    leave();
    const saved = dismissWelcome(true).catch(() => null);
    // After the close is in, so an early Undo never lands first
    const undo = async () => {
      reopen();
      // A close that never saved leaves nothing to undo
      if (!(await saved)?.ok) return;
      const undone = await dismissWelcome(false).catch(() => null);
      if (!undone?.ok) {
        leave();
        showToast({ title: SAVE_FAILED, tone: 'error' });
      }
    };
    const toast = showToast({
      action: { label: setup.close.undo, onClick: undo },
      title: setup.close.toast,
    });
    void saved.then((result) => {
      if (!result?.ok) {
        reopen();
        showToast({ id: toast, title: SAVE_FAILED, tone: 'error' });
      }
    });
  }, [leave, reopen, setup]);
  const exit = reduced ? FADE_OUT : LEAVE;
  const transition = open
    ? reduced
      ? FADE_IN_TIMING
      : RISE_TIMING
    : reduced
      ? FADE_OUT_TIMING
      : LEAVE_TIMING;
  const initial = reduced ? FADE_OUT : RISE_FROM;
  return (
    <CloseContext value={close}>
      {/* popLayout: the card leaves out of the flow, so what's under it
          moves up as it fades rather than after */}
      <AnimatePresence initial={false} mode="popLayout">
        {open ? (
          <m.div
            animate={HERE}
            className={className}
            exit={exit}
            initial={initial}
            key="setup"
            ref={card}
            transition={transition}
          >
            {children}
          </m.div>
        ) : null}
      </AnimatePresence>
    </CloseContext>
  );
}
