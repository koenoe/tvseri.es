import type { ReactNode } from 'react';

import cn from '@/lib/cn';
import { type AppBrand, brandOf } from '../../_lib/services';
import type { StatusDot } from '../_lib/appState';
import PopDot from './motion/PopDot';

const DOT: Readonly<Record<Exclude<StatusDot, 'receiving'>, string>> = {
  // a short bar, centred in the dot's box: can't connect here
  dash: 'bg-[linear-gradient(rgb(255_255_255/0.5),rgb(255_255_255/0.5))] bg-center bg-no-repeat bg-size-[100%_2px]',
  // hollow
  none: 'border-[1.5px] border-white/50 rounded-full',
  // a stop square
  paused: 'rounded-2 bg-white/45',
  // dashed ring
  wait: 'rounded-full border-[1.5px] border-white/50 border-dashed',
};

/** The line's ink: white while receiving, the warning red for a problem */
const TONE = {
  danger: 'text-danger',
  quiet: 'text-white/60',
  strong: 'text-white',
} as const;

/**
 * The status line under a card's name: a small mark and one line of text;
 * on a phone never two (cut with an ellipsis, the open card says the rest),
 * so a card streaming in is as tall as its placeholder.
 * The mark is decoration; the text carries the meaning. Inside a `CrossFade`
 * the mark pops in with a new state. Your services' rows use it too.
 */
export default function AppStatus({
  brand = 'plex',
  children,
  dot = 'none',
  oneLine = false,
  tone = 'quiet',
}: Readonly<{
  /** The colour a receiving dot fills with */
  brand?: AppBrand;
  children: ReactNode;
  dot?: StatusDot;
  /**
   * One line on every width: a row in Your services has no room for a
   * second (a card's line wraps from a tablet up)
   */
  oneLine?: boolean;
  /** `strong` while receiving; `danger` for a problem, its dot red too */
  tone?: keyof typeof TONE;
}>) {
  // The solid dot: round, in the connected panel's brand accent
  const brandDot = dot === 'receiving' ? brandOf(brand).dot : DOT[dot];
  const mark = tone === 'danger' ? 'rounded-full bg-danger' : brandDot;
  const dotClasses = cn('mt-1.25 size-2 shrink-0 box-border', mark);
  const classes = cn('flex min-w-0 items-start gap-2 text-meta', TONE[tone]);
  const textClasses = cn('min-w-0', oneLine ? 'truncate' : 'max-md:truncate');
  return (
    <span className={classes}>
      <PopDot className={dotClasses} />
      <span className={textClasses}>{children}</span>
    </span>
  );
}
