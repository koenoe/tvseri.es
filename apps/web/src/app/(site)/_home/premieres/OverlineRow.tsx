import type { ReactNode } from 'react';

import cn from '@/lib/cn';
import { COUNTDOWN_OVERLINE } from './countdownLayout';

/**
 * The Countdown's top line: its label (`MomentLabel`) left and its page dots
 * right, opposite it. The dots' 44px row centres on the label's 20px line and
 * its 12px padding stands outside the row, so the drawn dots end at the row's
 * right edge.
 */
const ROW = cn(
  'absolute z-3 flex items-center justify-between gap-3',
  COUNTDOWN_OVERLINE,
);

export default function OverlineRow({
  dots,
  label,
}: Readonly<{
  /** `PageDots` (or its placeholder); none with one premiere */
  dots?: ReactNode;
  label: ReactNode;
}>) {
  return (
    <div className={ROW} data-overline="">
      {label}
      {dots ? (
        <div className="-my-3 -mr-3 flex shrink-0" data-overline-dots="">
          {dots}
        </div>
      ) : null}
    </div>
  );
}
