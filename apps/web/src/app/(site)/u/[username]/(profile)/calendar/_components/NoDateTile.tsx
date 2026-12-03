import {
  type NoDateYetItem,
  type ReturnConfidence,
  type ReturnEstimate,
  seasonCode,
} from '@tvseri.es/schemas';
import { plural } from '@tvseri.es/utils';

import { clockGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import LanePoster from '@/components/ui/lane/LanePoster';
import LevelMeter from '@/components/ui/meter/LevelMeter';
import TileLink from '@/components/ui/tile/TileLink';
import cn from '@/lib/cn';
import { formatMonthYear } from '@/lib/format/date';
import { confidenceLabel, estimateLine } from '@/lib/format/returnEstimate';
import showPath from '@/lib/routing/showPath';
import { NO_DATE_LINES, NO_DATE_TILE } from './calendarStyles';

const TILE = cn(
  NO_DATE_TILE,
  'transition-[background-color,scale] duration-[100ms,150ms] ease-out hover:bg-white/7 active:scale-96',
);

/**
 * Without an estimate, what TMDB knows: the rest of a split season, the
 * listed season and its episodes, or only the renewal
 */
const factOf = (item: NoDateYetItem) => {
  const code = seasonCode(item.nextSeason);
  if (item.resumes) return `Rest of ${code} to come`;
  return item.listedEpisodes
    ? `${code} · ${plural(item.listedEpisodes, 'episode')} listed`
    : `Renewed for ${code}`;
};

/** Line 2: the pink season, when it is probably back and the meter for how sure */
function EstimateLine({
  code,
  confidence,
  words,
}: Readonly<{
  code: string;
  confidence: ReturnConfidence;
  words: string;
}>) {
  return (
    <span className="flex min-w-0 items-center gap-1.5 text-caption leading-[18px] font-medium text-white/85">
      <span className="truncate">
        <span className="text-pink-light">{code}</span> · {words}
      </span>
      <LevelMeter confidence={confidence} />
    </span>
  );
}

/**
 * The tile's one name, its visible words first (so a voice command that
 * reads them finds it), then the confidence the meter shows without words
 */
const nameOf = (
  item: NoDateYetItem,
  line: string,
  estimate: ReturnEstimate,
) => {
  const aired = item.lastAired
    ? ` Last aired ${formatMonthYear(item.lastAired)}.`
    : '';
  return `${item.title}. ${line}, ${confidenceLabel(estimate.confidence).toLowerCase()}.${aired}`;
};

/**
 * A renewed show with no date: its poster, name, when it is probably back
 * (or, without an estimate, the one fact TMDB gives) and when it last
 * aired. An estimate, never a date: it always says "probably", carries its
 * confidence, and its reason is one click away in the show's Information.
 * A link to the show.
 */
export default function NoDateTile({
  item,
}: Readonly<{ item: NoDateYetItem }>) {
  const href = showPath(item.seriesId, item.slug);
  const { estimate } = item;
  const line = estimate ? estimateLine(item.nextSeason, estimate) : null;
  const name = estimate && line ? nameOf(item, line.text, estimate) : undefined;
  return (
    <TileLink aria-label={name} className={TILE} href={href}>
      <LanePoster className="rounded-6" src={item.posterImage} width={40} />
      <span className={NO_DATE_LINES}>
        <span
          className="truncate text-body-sm leading-[22px] font-semibold"
          title={item.title}
        >
          {item.title}
        </span>
        {estimate && line ? (
          <EstimateLine
            code={line.code}
            confidence={estimate.confidence}
            words={line.words}
          />
        ) : (
          <span className="truncate text-caption leading-[18px] font-medium text-pink-light">
            {factOf(item)}
          </span>
        )}
        {item.lastAired ? (
          <span className="inline-flex items-center gap-[5px] whitespace-nowrap text-caption leading-[18px] text-white/60 tabular-nums">
            <Icon glyph={clockGlyph} size={12} />
            Last aired {formatMonthYear(item.lastAired)}
          </span>
        ) : null}
      </span>
    </TileLink>
  );
}
