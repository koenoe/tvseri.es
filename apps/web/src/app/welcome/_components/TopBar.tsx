import type { ReactNode } from 'react';

import Button from '@/components/ui/button/Button';
import { HIT_Y } from '@/components/ui/button/hitArea';
import { ButtonFace } from '@/components/ui/ghost/ghosts';
import Logo from '@/components/ui/Logo';
import cn from '@/lib/cn';
import { WELCOME_COPY } from '@/lib/welcome/copy';

import { TOP_BAR } from './layout';

// -mr-3.5 takes back the pill's padding: the words end on the column's edge,
// under the bar's Continue; HIT_Y[4] takes the 36px pill to 44px for the
// pointer
const LATER_CLASS = `${HIT_Y[4]} pointer-events-auto -mr-3.5 justify-self-end`;

/** Later on a phone, by CSS so the first paint is right */
function LaterWords() {
  const { later, laterShort } = WELCOME_COPY.actions;
  return (
    <>
      <span className="md:hidden">{laterShort}</span>
      <span className="max-md:hidden">{later}</span>
    </>
  );
}

/** Set up later, on every step but the last, where Done is the way out */
export function LaterButton({ onLater }: Readonly<{ onLater: () => void }>) {
  return (
    <Button className={LATER_CLASS} onClick={onLater} size="sm" variant="quiet">
      <LaterWords />
    </Button>
  );
}

/** Set up later in the static shell: its box, gone on the last step */
const LATER_SHELL = cn(
  LATER_CLASS,
  '[html[data-welcome-step=history]_&]:hidden',
);

export function LaterShell() {
  return (
    <ButtonFace className={LATER_SHELL} size="sm" variant="quiet">
      <LaterWords />
    </ButtonFace>
  );
}

/**
 * The logo, the step indicator top-centred, and Set up later (`later`).
 * One bar for the page and its static shell (`WelcomeSkeleton`), so nothing
 * in it moves when the page arrives. Pinned transparently over the scroll
 * pane (never `fixed`, so Safari still colours its bar from the dynamic page
 * ground).
 */
export default function TopBar({
  indicator,
  later,
}: Readonly<{
  indicator?: ReactNode;
  /** null on the last step */
  later: ReactNode;
}>) {
  return (
    <header className={TOP_BAR}>
      <span className="pointer-events-auto min-w-0 justify-self-start">
        <Logo
          className="max-md:h-5 max-md:w-[103.4px] max-[380px]:h-4 max-[380px]:w-[83px]"
          size={24}
        />
      </span>
      {indicator ?? <span />}
      {later ?? <span />}
    </header>
  );
}
