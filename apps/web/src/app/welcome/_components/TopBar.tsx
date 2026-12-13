import type { ReactNode } from 'react';

import Button from '@/components/ui/button/Button';
import Logo from '@/components/ui/Logo';
import { WELCOME_COPY } from '@/lib/welcome/copy';

import { TOP_BAR } from './layout';

/**
 * The logo, the step indicator top-centred, and Set up later (Later on a
 * phone, by CSS so the first paint is right) on every step but the last,
 * where Done is the way out. In the page's flow, never fixed: Safari takes
 * its bar colour from a fixed element at the top (DESIGN.md).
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
      <Logo className="max-md:h-5 max-md:w-[103.4px]" size={24} />
      {indicator ?? <span />}
      {onLater ? (
        <Button
          className="justify-self-end"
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
