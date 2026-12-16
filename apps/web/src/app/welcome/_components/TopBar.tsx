import type { ReactNode } from 'react';

import Button from '@/components/ui/button/Button';
import Logo from '@/components/ui/Logo';
import { WELCOME_COPY } from '@/lib/welcome/copy';

import { TOP_BAR } from './layout';

/**
 * The logo, the step indicator top-centred, and Set up later (Later on a
 * phone, by CSS so the first paint is right) on every step but the last,
 * where Done is the way out. Pinned transparently over the scroll pane (never
 * `fixed`, so Safari still colours its bar from the dynamic page ground).
 */
export default function TopBar({
  indicator,
  onLater,
}: Readonly<{
  indicator?: ReactNode;
  /** null on the last step */
  onLater: (() => void) | null;
}>) {
  const { later, laterShort } = WELCOME_COPY.actions;
  return (
    <header className={TOP_BAR}>
      <span className="pointer-events-auto min-w-0 justify-self-start">
        <Logo
          className="max-md:h-5 max-md:w-[103.4px] max-[380px]:h-4 max-[380px]:w-[83px]"
          size={24}
        />
      </span>
      {indicator ?? <span />}
      {onLater ? (
        <Button
          // -mr-3.5 takes back the pill's padding: the words end on the
          // column's edge, under the bar's Continue
          className="pointer-events-auto -mr-3.5 justify-self-end"
          onClick={onLater}
          size="sm"
          variant="quiet"
        >
          <span className="md:hidden">{laterShort}</span>
          <span className="max-md:hidden">{later}</span>
        </Button>
      ) : (
        <span />
      )}
    </header>
  );
}
