import Image from 'next/image';

import { bingeGlyph } from '@/components/ui/icon/glyphs';
import MetaItem from '@/components/ui/meta/MetaItem';
import {
  TRACK_LOOK,
  Track,
  TrackFill,
} from '@/components/ui/progress/ProgressTrack';
import TileLink from '@/components/ui/tile/TileLink';
import cn from '@/lib/cn';
import type { LaterText, LaterRow as Row } from '@/lib/profile/later';
import showPath from '@/lib/routing/showPath';
import { LANE_ROW } from '../../blocks/Lane';

const LINK = cn(LANE_ROW, 'transition-colors hover:bg-white/6');
const POSTER =
  'h-[60px] w-10 shrink-0 rounded-6 object-cover shadow-[0_8px_16px_-8px_rgb(0_0_0/0.8)]';

/** "44 days to go": beside the title from md, on the date line on a phone */
const TO_GO_WIDE =
  'shrink-0 whitespace-nowrap text-caption text-white/60 tabular-nums max-md:hidden';
const TO_GO_PHONE = 'tabular-nums md:hidden';

const TONES = {
  cyan: 'font-medium text-cyan',
  pink: 'font-medium text-pink-light',
} as const;

/** A fact's words, and on a phone their short form where it differs */
function Words({ fact }: Readonly<{ fact: LaterText }>) {
  if (!fact.short) {
    return fact.text;
  }
  return (
    <>
      <span className="max-md:hidden">{fact.text}</span>
      <span className="md:hidden">{fact.short}</span>
    </>
  );
}

/** One fact of the date line: the binge glyph before a held season's wait */
function Fact({
  className,
  fact,
}: Readonly<{ className?: string; fact: LaterText }>) {
  if (fact.glyph) {
    return (
      <MetaItem className={className} icon={bingeGlyph} shrink>
        <Words fact={fact} />
      </MetaItem>
    );
  }
  const classes = cn('min-w-0 truncate', className);
  return <span className={classes}>{fact.text}</span>;
}

/**
 * The 4px line runs to the day the row counts to, filled to today. Fixed lines
 * (24, 4, 20px), so the row keeps one height whatever its words.
 */
export default function LaterRow({ row }: Readonly<{ row: Row }>) {
  const leadClass = cn('max-w-full', TONES[row.tone]);
  const href = showPath(row.seriesId, row.slug);
  return (
    <TileLink className={LINK} href={href}>
      {row.posterImage ? (
        <Image
          alt=""
          className={POSTER}
          height={60}
          src={row.posterImage}
          width={40}
        />
      ) : (
        <span className="h-[60px] w-10 shrink-0 rounded-6 bg-white/6" />
      )}
      <span className="flex min-w-0 flex-1 flex-col gap-2">
        <span className="flex h-6 items-baseline justify-between gap-2.5">
          <span
            className="min-w-0 truncate text-body-sm font-semibold"
            title={row.title}
          >
            {row.title}
          </span>
          <span className={TO_GO_WIDE}>{row.toGo}</span>
        </span>
        <Track label={row.label} look={TRACK_LOOK.wait}>
          <TrackFill at={row.at} tone={row.tone} />
        </Track>
        {/* One line: what it counts to stays whole at the left; what follows drops whole when it doesn't fit (it wraps out of the clipped line). On a phone the title has its line to itself and "44 days to go" joins this one */}
        <span className="flex h-5 flex-wrap content-start justify-between gap-x-2.5 gap-y-8 overflow-clip whitespace-nowrap text-caption text-white/60">
          <Fact className={leadClass} fact={row.lead} />
          <span className={TO_GO_PHONE}>{row.toGo}</span>
          {row.aside ? <Fact fact={row.aside} /> : null}
        </span>
      </span>
    </TileLink>
  );
}
