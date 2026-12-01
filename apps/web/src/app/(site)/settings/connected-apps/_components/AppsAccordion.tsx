'use client';

import { useReducedMotion } from 'motion/react';
import * as m from 'motion/react-m';
import {
  createContext,
  type MouseEvent,
  type ReactNode,
  use,
  useCallback,
  useMemo,
  useState,
} from 'react';
import {
  FOLD_OPEN,
  FOLD_OPEN_TIMING,
  FOLD_SHUT,
  FOLD_SHUT_TIMING,
  FOLD_SNAP,
} from '@/components/motion/fold';
import holdInPlace from '@/components/motion/holdInPlace';
import Button from '@/components/ui/button/Button';
import FoldLabel from '@/components/ui/fold/FoldLabel';
import cn from '@/lib/cn';
import type { AppBrand } from '../../_lib/services';

import {
  APP_BODY_CLASS,
  APP_TOGGLE_CLASS,
  APP_TOGGLE_REACH_CLASS,
} from './layout';
import { NeedsYouFlashContext } from './motion/NeedsYouFlash';

type Accordion = Readonly<{
  /**
   * A row's next step opened it and asked for its body's action to be
   * pointed at (`n` tells one ask from the next); null once a toggle is
   * pressed
   */
  asked: Readonly<{ app: AppBrand; n: number }> | null;
  /** The viewer's own pick; null until they press a toggle */
  chosen: AppBrand | '' | null;
  /** The card that opens on its own (the server's pick) */
  needsYou: Promise<AppBrand | ''>;
  /** A toggle's press: opens `app` ('' shuts all), calling off any ask */
  choose: (app: AppBrand | '') => void;
  /** A next step's press: opens `app`, pointing at its action with `flash` */
  reveal: (app: AppBrand, flash: boolean) => void;
}>;

const AccordionContext = createContext<Accordion | null>(null);

const useAccordion = (): Accordion => {
  const value = use(AccordionContext);
  if (!value) {
    throw new Error('Wrap the app rows in <AppsAccordion>');
  }
  return value;
};

/** The open row: the viewer's pick, else the one that needs them */
const useOpen = (): Readonly<{
  asked: Accordion['asked'];
  choose: Accordion['choose'];
  /** Nobody has pressed a toggle: the server's pick still holds */
  untouched: boolean;
  open: AppBrand | '';
  reveal: Accordion['reveal'];
}> => {
  const { asked, choose, chosen, needsYou, reveal } = useAccordion();
  // Read inside each row's own boundary, which streams after the
  // statuses this waits on are read anyway
  return {
    asked,
    choose,
    open: chosen ?? use(needsYou),
    reveal,
    untouched: chosen === null,
  };
};

/**
 * Which app row is open: one at a time, and at first only a row that
 * needs the viewer (`appNeedingYou`). The rows themselves stay
 * server-rendered children; only this state and the toggles are client.
 */
export function AppsAccordion({
  children,
  needsYou,
}: Readonly<{ children: ReactNode; needsYou: Promise<AppBrand | ''> }>) {
  const [chosen, setChosen] = useState<AppBrand | '' | null>(null);
  const [asked, setAsked] = useState<Accordion['asked']>(null);
  const choose = useCallback((app: AppBrand | '') => {
    setChosen(app);
    setAsked(null);
  }, []);
  const reveal = useCallback((app: AppBrand, flash: boolean) => {
    setChosen(app);
    setAsked((now) => (flash ? { app, n: (now?.n ?? 0) + 1 } : null));
  }, []);
  const value = useMemo<Accordion>(
    () => ({ asked, choose, chosen, needsYou, reveal }),
    [asked, choose, chosen, needsYou, reveal],
  );
  return <AccordionContext value={value}>{children}</AccordionContext>;
}

const TOGGLE = cn(APP_TOGGLE_CLASS, APP_TOGGLE_REACH_CLASS);

/** The toggle's id: where focus goes when the card's own content leaves */
export const appToggleId = (app: AppBrand) => `${app}-toggle`;

/** The longer fold (opening): the pressed header is held for its length */
const FOLD_MS = FOLD_OPEN_TIMING.height.duration * 1000;

/**
 * A row's open state and its next step's way in (`RowTrailView`): `reveal`
 * opens the row, holding the pressed row in place as the toggle does, and
 * with `flash` rings the body's matching action once the fold has ended.
 * The pressed step leaves with the row open: focus it held goes to the
 * row's toggle, the way into the body.
 */
export function useAppRow(app: AppBrand): Readonly<{
  open: boolean;
  reveal: (pressed: Element, flash: boolean) => void;
}> {
  const { open, reveal } = useOpen();
  const revealHere = useCallback(
    (pressed: Element, flash: boolean) => {
      holdInPlace(pressed, FOLD_MS);
      reveal(app, flash);
      if (pressed.contains(document.activeElement)) {
        document.getElementById(appToggleId(app))?.focus();
      }
    },
    [app, reveal],
  );
  return { open: open === app, reveal: revealHere };
}

/**
 * "Open" while closed, "Hide" while open, cross-fading in one width; the
 * chevron turns. Opening a card shuts the open one, which may be above it:
 * the pressed header stays under the pointer while that fold runs.
 */
export function AppToggle({
  app,
  name,
}: Readonly<{ app: AppBrand; name: string }>) {
  const { choose, open } = useOpen();
  const isOpen = open === app;
  const label = isOpen ? 'Hide' : 'Open';
  const onClick = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      holdInPlace(event.currentTarget, FOLD_MS);
      choose(isOpen ? '' : app);
    },
    [choose, isOpen, app],
  );
  const accessibleLabel = `${label} ${name}`;
  const id = appToggleId(app);
  return (
    <Button
      aria-expanded={isOpen}
      aria-label={accessibleLabel}
      className={TOGGLE}
      id={id}
      onClick={onClick}
      variant="tonal"
    >
      <FoldLabel label="Open" open={isOpen} openLabel="Hide" size={13} />
    </Button>
  );
}

/** Shut and settled, the body is hidden as well: out of reach for find and assistive tech */
const BODY_OPEN = { ...FOLD_OPEN, visibility: 'visible' } as const;
const BODY_SHUT = {
  ...FOLD_SHUT,
  transitionEnd: { visibility: 'hidden' },
} as const;

/**
 * The row's body, kept mounted: it folds open and shut as the calendar's No
 * date yet does (`components/motion/fold`), and a shut one is inert. Every
 * row arrives shut, as its placeholder, so nothing below jumps; the one
 * that needs the viewer then plays its fold open and, once it has ended,
 * flashes round its primary action (`FlashTarget`), as a row opened by its
 * next step does. A press on any toggle first calls that off.
 */
export function AppBody({
  app,
  children,
}: Readonly<{ app: AppBrand; children: ReactNode }>) {
  const { asked, open, untouched } = useOpen();
  const reduced = useReducedMotion();
  const opened = open === app;
  // Opened by the server's pick, not a press: its fold is the arrival
  const [arrivedOpen] = useState(opened && untouched);
  // A next step's ask for this row: each new one may ring again
  const ask = asked?.app === app ? asked.n : 0;
  const [flash, setFlash] = useState<'due' | 'done' | 'none'>('none');
  const [flashFor, setFlashFor] = useState(ask);
  if (flashFor !== ask) {
    setFlashFor(ask);
    setFlash('none');
  }
  const pointing = (arrivedOpen && untouched) || ask > 0;
  const shutTiming = reduced ? FOLD_SNAP : FOLD_SHUT_TIMING;
  const openTiming = reduced ? FOLD_SNAP : FOLD_OPEN_TIMING;
  const transition = opened ? openTiming : shutTiming;
  const settled = useCallback(() => {
    if (opened && pointing) {
      setFlash((now) => (now === 'none' ? 'due' : now));
    }
  }, [opened, pointing]);
  const flashValue = useMemo(
    () => ({ due: flash === 'due' && pointing, end: () => setFlash('done') }),
    [flash, pointing],
  );
  return (
    <m.div
      animate={opened ? BODY_OPEN : BODY_SHUT}
      className="overflow-hidden"
      inert={!opened}
      initial={BODY_SHUT}
      onAnimationComplete={settled}
      transition={transition}
    >
      <NeedsYouFlashContext value={flashValue}>
        <div className={APP_BODY_CLASS}>{children}</div>
      </NeedsYouFlashContext>
    </m.div>
  );
}
