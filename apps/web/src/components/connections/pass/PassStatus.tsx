import type { AppConnectionCard } from '@tvseri.es/schemas';

import cn from '@/lib/cn';
import LocalMoment from '../LocalMoment';

type Dot = AppConnectionCard['status']['dot'];

/**
 * The pass's dot (`passes-spec` §1.1): white is data flowing, a ring is
 * waiting, and only a run under way moves. The brand is the pass's ground,
 * so a dot that is the brand's on a grey card is white here.
 */
const DOT: Readonly<Record<Dot, string>> = {
  dash: 'h-0.5 rounded-full bg-white/50',
  need: 'rounded-full bg-[#ff8a8a]',
  none: 'rounded-full shadow-[inset_0_0_0_1.5px_rgb(255_255_255/0.8)]',
  // two bars: a pause
  paused:
    'h-2.5 rounded-[1px] bg-[linear-gradient(90deg,#fff_0_3px,transparent_3px_5px,#fff_5px_8px)]',
  receiving: 'rounded-full bg-white',
  running: 'pass-pulse rounded-full bg-white text-white',
  wait: 'rounded-full shadow-[inset_0_0_0_1.5px_rgb(255_255_255/0.8)]',
};

export function PassDot({ dot }: Readonly<{ dot: Dot }>) {
  const classes = cn('size-2 flex-none', DOT[dot]);
  return <span aria-hidden="true" className={classes} />;
}

/**
 * One line under the name, never two: the dot, the server's words, the
 * moment worded on this clock, and what follows it (" · Robin").
 */
export default function PassStatus({
  status,
}: Readonly<{
  status: Readonly<
    Pick<AppConnectionCard['status'], 'after' | 'at' | 'dot' | 'text'>
  >;
}>) {
  return (
    <p className="col-span-full row-start-2 flex min-w-0 items-center gap-2 text-meta text-white/85">
      <PassDot dot={status.dot} />
      <span className="truncate">
        {status.text}
        {status.at === null ? null : <LocalMoment at={status.at} style="at" />}
        {status.after}
      </span>
    </p>
  );
}
