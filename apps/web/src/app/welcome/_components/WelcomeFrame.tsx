'use client';

import type { CSSProperties, ReactNode } from 'react';

import { toPageColor } from '@/components/background/pageColor';
import PageSlide from '@/components/motion/PageSlide';

import type { Art } from './Ground';
import Ground from './Ground';
import { WELCOME_STAGE } from './layout';
import OfflineLine from './OfflineLine';

type Props = Readonly<{
  art: Art | null;
  /** The action bar, outside the slide so it stays put between steps */
  bar: ReactNode;
  children: ReactNode;
  /** 1 forward, -1 back */
  direction: number;
  /** The opening: the sharp backdrop, no offline line */
  isIntro: boolean;
  /** The offline line's words */
  offline: string;
  pageKey: string;
  topBar: ReactNode;
}>;

/**
 * The welcome's full-viewport frame: the page colour and ground from the
 * art, the top bar, and the step sliding in the stage above the action bar.
 */
export default function WelcomeFrame({
  art,
  bar,
  children,
  direction,
  isIntro,
  offline,
  pageKey,
  topBar,
}: Props) {
  const pageStyle = {
    '--color-page': toPageColor(art?.color ?? undefined),
  } as CSSProperties;
  return (
    <div
      className="relative isolate flex h-dvh items-center justify-center overflow-hidden"
      style={pageStyle}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-20 bg-(--color-page)"
      />
      <Ground art={art} sharp={isIntro} />
      {topBar}
      <div className={WELCOME_STAGE}>
        <div className="relative flex h-full flex-col overflow-hidden">
          <OfflineLine hidden={isIntro} text={offline} />
          <div className="min-h-0 flex-1 overflow-hidden">
            <PageSlide
              className="h-full"
              direction={direction}
              pageKey={pageKey}
            >
              {children}
            </PageSlide>
          </div>
        </div>
        {bar}
      </div>
    </div>
  );
}
