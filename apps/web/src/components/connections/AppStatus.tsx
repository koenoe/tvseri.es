import type { ReactNode } from 'react';

import cn from '@/lib/cn';
import type { StatusDot } from '@/lib/connections/appState';
import { type AppBrand, brandOf } from '@/lib/connections/services';
import PopDot from './PopDot';

const DOT: Readonly<Record<Exclude<StatusDot, 'receiving'>, string>> = {
  // a short bar, centred in the dot's box: can't connect here
  dash: 'bg-[linear-gradient(rgb(255_255_255/0.5),rgb(255_255_255/0.5))] bg-center bg-no-repeat bg-size-[100%_2px]',
  none: 'border-[1.5px] border-white/50 rounded-full',
  // a stop square
  paused: 'rounded-2 bg-white/45',
  wait: 'rounded-full border-[1.5px] border-white/50 border-dashed',
};

const LOOK = {
  card: {
    dot: 'mt-1.25 size-2',
    line: 'gap-2 text-meta',
    text: 'max-md:truncate',
  },
  row: {
    dot: 'mt-[6.5px] size-[7px]',
    line: 'gap-1.5 text-caption',
    text: 'truncate',
  },
} as const;

const TONE = {
  danger: 'text-danger',
  quiet: 'text-white/60',
  strong: 'text-white',
} as const;

/**
 * One line of text; on a phone never two (cut with an ellipsis, the open card
 * says the rest), so a card streaming in is as tall as its placeholder. The
 * mark is decoration; the text carries the meaning.
 */
export default function AppStatus({
  brand = 'plex',
  children,
  dot = 'none',
  size = 'card',
  tone = 'quiet',
}: Readonly<{
  /** The colour a receiving dot fills with */
  brand?: AppBrand;
  children: ReactNode;
  dot?: StatusDot;
  /**
   * `row`: a row in Your services, under a 14px name: one line on every
   * width, in the caption size with a 7px dot, so "Needs you · signed out"
   * fits a phone's name column (a card's line wraps from a tablet up)
   */
  size?: 'card' | 'row';
  /** `strong` while receiving; `danger` for a problem, its dot red too */
  tone?: keyof typeof TONE;
}>) {
  const brandDot = dot === 'receiving' ? brandOf(brand).dot : DOT[dot];
  const mark = tone === 'danger' ? 'rounded-full bg-danger' : brandDot;
  const dotClasses = cn('shrink-0 box-border', LOOK[size].dot, mark);
  const classes = cn('flex min-w-0 items-start', LOOK[size].line, TONE[tone]);
  const textClasses = cn('min-w-0', LOOK[size].text);
  return (
    <span className={classes}>
      <PopDot className={dotClasses} />
      <span className={textClasses}>{children}</span>
    </span>
  );
}
