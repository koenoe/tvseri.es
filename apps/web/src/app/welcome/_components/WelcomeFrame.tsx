'use client';

import type { CSSProperties, ReactNode } from 'react';

import { toPageColor } from '@/components/background/pageColor';
import PageSlide from '@/components/motion/PageSlide';
import useOnline from '@/components/ui/error/useOnline';
import { historyGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';

import type { Art } from './Ground';
import Ground from './Ground';
import { WELCOME_STAGE } from './layout';

/** Offline, every save still waits to go: said once, above the step */
function OfflineBanner({ text }: Readonly<{ text: string }>) {
  return (
    <div
      className="z-10 flex shrink-0 justify-center px-gutter pt-16 md:pt-20"
      role="status"
    >
      <div className="inline-flex max-w-[min(560px,100%)] items-center gap-2 rounded-14 bg-ground-deep/90 px-3.5 py-2 text-caption text-white/80 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.14)] backdrop-blur-md sm:rounded-full">
        <Icon
          className="shrink-0 text-white/60"
          glyph={historyGlyph}
          size={14}
        />
        <span>{text}</span>
      </div>
    </div>
  );
}

type Props = Readonly<{
  art: Art | null;
  /** The action bar, outside the slide so it stays put between steps */
  bar: ReactNode;
  children: ReactNode;
  /** 1 forward, -1 back */
  direction: number;
  /** The opening: the sharp backdrop, no offline line */
  isIntro: boolean;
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
  const online = useOnline();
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
          {!isIntro && !online ? <OfflineBanner text={offline} /> : null}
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
