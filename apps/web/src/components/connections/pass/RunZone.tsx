'use client';

import type { AppConnectionCard } from '@tvseri.es/schemas';
import { AnimatePresence } from 'motion/react';
import * as m from 'motion/react-m';
import RollingCount from '@/components/motion/RollingCount';
import { MOVE_SPRING } from '@/components/motion/springs';
import { calendarGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import PassPoster from './PassPoster';
import SinceText from './SinceText';

type Sync = NonNullable<AppConnectionCard['sync']>;
type BroughtIn = NonNullable<AppConnectionCard['broughtIn']>;

/** A series landing: it drops in from above on the `move` spring */
const LAND = { opacity: 0, scale: 0.9, y: -28 } as const;
const LANDED = { opacity: 1, scale: 1, y: 0 } as const;

/**
 * A first sync under way (`passes-spec` §1.1, syncing): how far back it
 * reads, the bar, the counts rolling, and the series it brought in landing
 * one by one. A pass 500 wide shows them as 64 × 96 posters that wrap.
 */
export default function RunZone({
  broughtIn,
  sync,
}: Readonly<{ broughtIn: BroughtIn | null; sync: Sync }>) {
  const posters = broughtIn?.posters ?? [];
  return (
    <div className="flex flex-col">
      {sync.since ? (
        <p className="flex h-5 items-center gap-2 text-meta text-white/85">
          <Icon glyph={calendarGlyph} size={14} />
          <SinceText since={sync.since} />
        </p>
      ) : null}
      <span className="relative mt-3 block h-0.75 overflow-hidden rounded-full bg-white/16">
        <i className="pass-bar-slide absolute inset-y-0 left-0 w-[34%] rounded-full bg-white" />
      </span>
      <dl className="mt-4 grid grid-cols-2 gap-4">
        {sync.counts.map(({ count, key, words }) => (
          <div className="flex flex-col-reverse" key={key}>
            <dt className="text-meta text-white/85">{words}</dt>
            <dd className="text-[40px]/12 font-bold tracking-[-0.01em] tabular-nums">
              <RollingCount value={count ?? 0} />
            </dd>
          </div>
        ))}
      </dl>
      {broughtIn ? (
        <div className="mt-7 flex min-h-16 flex-wrap items-center gap-2 @min-[500px]/pass:mt-5 @min-[500px]/pass:min-h-0">
          <AnimatePresence initial={false}>
            {posters.map(({ poster, seriesId, title }) => (
              <m.span
                animate={LANDED}
                initial={LAND}
                key={seriesId}
                transition={MOVE_SPRING}
              >
                <PassPoster
                  className="h-16 w-[43px] rounded-6 @min-[500px]/pass:h-24 @min-[500px]/pass:w-16"
                  poster={poster}
                  sizes="64px"
                  title={title}
                />
              </m.span>
            ))}
          </AnimatePresence>
          <p className="ml-1.5 text-meta whitespace-nowrap text-white/85">
            {posters.length === 0 ? broughtIn.empty : broughtIn.title}
          </p>
        </div>
      ) : null}
    </div>
  );
}
