import type { AppConnectionCard } from '@tvseri.es/schemas';
import type { ReactNode } from 'react';

import { checklistGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import cn from '@/lib/cn';
import type { HeadStatus } from '@/lib/connections/passView';
import { type AppBrand, brandOf } from '@/lib/connections/services';
import LocalMoment from '../LocalMoment';

type Dot = AppConnectionCard['status']['dot'];

/**
 * The pass's dot (`passes-spec` §1.1): white is data flowing, a ring is
 * waiting, and only a run under way moves. The brand is the pass's ground,
 * so a dot that is the brand's on a grey card is white here.
 */
const DOT: Readonly<Record<Exclude<Dot, 'need'>, string>> = {
  dash: 'h-0.5 rounded-full bg-white/50',
  none: 'rounded-full shadow-[inset_0_0_0_1.5px_rgb(255_255_255/0.8)]',
  // two bars: a pause
  paused:
    'h-2.5 rounded-[1px] bg-[linear-gradient(90deg,#fff_0_3px,transparent_3px_5px,#fff_5px_8px)]',
  receiving: 'rounded-full bg-white',
  running:
    'size-3 animate-spin rounded-full border-2 border-white/30 border-t-white motion-reduce:[animation-duration:3s]',
  wait: 'rounded-full shadow-[inset_0_0_0_1.5px_rgb(255_255_255/0.8)]',
};

/** It needs the member: a "!", so it isn't said by colour alone */
const NEED = (
  <svg
    aria-hidden="true"
    className="size-3.5 flex-none"
    data-dot="need"
    viewBox="0 0 16 16"
  >
    <circle cx="8" cy="8" fill="#ff9b9b" r="8" />
    <path d="M8 3.8v5" stroke="#2a0a0c" strokeLinecap="round" strokeWidth="2" />
    <circle cx="8" cy="11.9" fill="#2a0a0c" r="1.2" />
  </svg>
);

export function PassDot({
  brand,
  dot,
}: Readonly<{
  /**
   * On a plain ground (a row in Your services): receiving takes the
   * brand's colour, as the brand isn't the ground there
   */
  brand?: AppBrand;
  dot: Dot;
}>) {
  if (dot === 'need') {
    return NEED;
  }
  const look = brand && dot === 'receiving' ? brandOf(brand).dot : DOT[dot];
  const classes = cn('size-2 flex-none', look);
  return <span aria-hidden="true" className={classes} data-dot={dot} />;
}

function Line({
  children,
  kind,
  mark,
}: Readonly<{ children: ReactNode; kind: 'calm' | 'cue'; mark: ReactNode }>) {
  return (
    <p
      className="flex min-w-0 items-center gap-[7px] text-meta text-white/85 [grid-area:1/1]"
      data-status={kind}
    >
      {mark}
      <span className="truncate">{children}</span>
    </p>
  );
}

const TO_REVIEW = (
  <Icon className="flex-none" glyph={checklistGlyph} size={14} />
);

/**
 * One line under the name: the dot, a few words, the moment worded on this
 * clock. With something to review
 * the stack says that instead (`cue`), and the line comes back as the pass
 * opens, its review right below (`passFlight`).
 */
export default function PassStatus({
  cue = null,
  status,
}: Readonly<{
  /** "30 to review" */
  cue?: string | null;
  status: HeadStatus;
}>) {
  const mark = <PassDot dot={status.dot} />;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)]">
      {cue === null ? null : (
        <Line kind="cue" mark={TO_REVIEW}>
          {cue}
        </Line>
      )}
      <Line kind="calm" mark={mark}>
        {status.text}
        {status.at === null ? null : <LocalMoment at={status.at} style="at" />}
      </Line>
    </div>
  );
}
