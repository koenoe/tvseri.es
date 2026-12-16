import type { ReactNode } from 'react';

import cn from '@/lib/cn';

/**
 * A Home card's top line: its label (`MomentLabel`) left and its page dots
 * right, opposite it (Did you know, the next big premiere). Each card places
 * the row (`className`: its insets, and `--tip-card-inset` for the dots'
 * title, which opens below them: the card clips what leaves it). The dots'
 * 44px row centres on the label's 20px line and its 12px padding stands
 * outside the row, so the drawn dots end at the row's right edge.
 */
const ROW = 'absolute z-3 flex items-center justify-between gap-3';

export default function OverlineRow({
  className,
  dots,
  label,
}: Readonly<{
  className: string;
  /** `PageDots` (or its placeholder); none for a card with one page */
  dots?: ReactNode;
  label: ReactNode;
}>) {
  const row = cn(ROW, className);
  return (
    <div className={row} data-overline="">
      {label}
      {dots ? (
        <div className="-my-3 -mr-3 flex shrink-0" data-overline-dots="">
          {dots}
        </div>
      ) : null}
    </div>
  );
}
