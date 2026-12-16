'use client';

import {
  createContext,
  type ReactNode,
  use,
  useCallback,
  useState,
} from 'react';

import cn from '@/lib/cn';

import { HEAD_TITLE } from './layout';

/** The title the welcome opened on, until another one mounts (`moved`) */
type Arrival = { first: HTMLHeadingElement | null; moved: boolean };

const ArrivalContext = createContext<Arrival>({ first: null, moved: true });

/**
 * One welcome's titles: the one it opens on leaves the focus where the page
 * put it; each one after takes it, so a step change (Start, Back, the
 * browser's arrows) never drops the focus to the page when the button that
 * had it goes (WCAG 2.4.3) and a screen reader hears the new step.
 */
export function StepArrival({ children }: Readonly<{ children: ReactNode }>) {
  const [arrival] = useState<Arrival>(() => ({ first: null, moved: false }));
  return <ArrivalContext value={arrival}>{children}</ArrivalContext>;
}

/** A step's title, the page's h1 */
export default function StepTitle({
  children,
}: Readonly<{ children: ReactNode }>) {
  const arrival = use(ArrivalContext);
  // Stable, so it runs as the title mounts, never on a rerender; the old
  // step's title, still sliding out, keeps its own
  const focusOnArrival = useCallback(
    (node: HTMLHeadingElement | null) => {
      if (!node) {
        return;
      }
      if (
        !arrival.moved &&
        (arrival.first === null || arrival.first === node)
      ) {
        arrival.first = node;
        // StrictMode detaches and attaches it again: still the first title
        return () => {
          if (!arrival.moved) {
            arrival.first = null;
          }
        };
      }
      arrival.moved = true;
      node.focus({ preventScroll: true });
    },
    [arrival],
  );
  const titleClass = cn(HEAD_TITLE, 'outline-none');
  return (
    <h1
      className={titleClass}
      data-slot="welcome-title"
      ref={focusOnArrival}
      tabIndex={-1}
    >
      {children}
    </h1>
  );
}
