import type { ReactNode } from 'react';

import cn from '@/lib/cn';

/** A ruler's words ("1990", "now"): 5px over its line */
export const RULER_LABEL =
  'absolute bottom-1.25 text-[12px] leading-4 font-medium text-white/72';

/**
 * A stretch of a section's ruler over its tile: a grey line with a tick
 * where the stretch starts and its label once, after the tick. A `join`ed
 * stretch runs on through the gap to the next (one line under a row);
 * `off` drops the line and tick (Duration's ended series, which sit apart).
 */
export default function Ruler({
  children,
  end,
  join,
  off,
}: Readonly<{
  children: ReactNode;
  /** at the line's far end ("now", the chevron) */
  end?: ReactNode;
  join?: boolean;
  off?: boolean;
}>) {
  const lineClass = cn(
    'relative block h-5.5 shrink-0 border-b mb-2 lg:mb-3 lg:h-6',
    off ? 'border-transparent' : 'border-white/22',
    join && '-mr-2.5 lg:-mr-4',
  );
  const labelClass = cn(
    RULER_LABEL,
    'inline-flex items-center gap-1.5 whitespace-nowrap',
    off ? 'left-0' : 'left-2',
  );
  return (
    <span aria-hidden className={lineClass}>
      {off ? null : (
        <span className="absolute -bottom-px left-0 h-2.25 w-px bg-white/55" />
      )}
      <span className={labelClass}>{children}</span>
      {end}
    </span>
  );
}
