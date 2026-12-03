import type { NextSeasonOutlook } from '@tvseri.es/schemas';

import LevelMeter from '@/components/ui/meter/LevelMeter';

import { nextSeasonFact } from './infoFacts';

/**
 * A returning show's next season: its date, or when it is probably back
 * with the meter and the confidence and its reason. The same for every
 * viewer, from the show's cached details, so it is there at first paint.
 * The confidence line is a step smaller than the value. Its meter sits in
 * a box one line tall, so it centres on the first line, not on a wrapped
 * block, and the wrapped lines hang under the words, not under the meter.
 */
export default function NextSeason({
  outlook,
}: Readonly<{ outlook: NextSeasonOutlook }>) {
  const { detail, value } = nextSeasonFact(outlook);
  return (
    <>
      <span className="block">{value}</span>
      {detail ? (
        <span className="flex items-start gap-1.5 text-meta text-white/60">
          <span className="flex h-[1lh] shrink-0 items-center">
            <LevelMeter confidence={detail.confidence} />
          </span>
          <span className="text-pretty">{detail.reason}</span>
        </span>
      ) : null}
    </>
  );
}
