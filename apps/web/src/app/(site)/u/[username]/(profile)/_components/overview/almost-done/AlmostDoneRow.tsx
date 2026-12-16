import { type AlmostDoneItem, parseEpisodeCode } from '@tvseri.es/schemas';
import { formatRuntime } from '@tvseri.es/utils';
import Image from 'next/image';

import LaneRow from '@/components/lane-row/LaneRow';
import { clockGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import {
  FINISH_WORDS,
  finishLabel,
  progressLabel,
  seasonSegments,
  toGoLabel,
} from '@/lib/profile/almostDoneCopy';
import showPath from '@/lib/routing/showPath';
import ToggleEye from '../../blocks/ToggleEye';
import { ALMOST_DONE_POSTER_FRAME, ALMOST_DONE_ROW } from './almostDoneLayout';

export default function AlmostDoneRow({
  item,
}: Readonly<{ item: AlmostDoneItem }>) {
  const { segments, total, watched } = seasonSegments(item);
  const progress = { label: progressLabel(watched, total), segments };
  const time = formatRuntime(item.timeLeftMinutes);
  const episode = parseEpisodeCode(item.code)?.episodeNumber ?? 1;
  const poster = (
    <span className={ALMOST_DONE_POSTER_FRAME}>
      {item.posterImage ? (
        <Image
          alt=""
          className="object-cover"
          fill
          sizes="48px"
          src={item.posterImage}
        />
      ) : null}
    </span>
  );
  const finishTitle = finishLabel(item.timeLeftMinutes) ?? undefined;
  // One line: "to finish the season" truncates first and the time is never
  // cut; the words can shrink to 0, so on a narrow line the group drops
  // whole. On a phone the title has its own line, "1 to go" joins this one
  // and the time goes without its words.
  const facts = time ? (
    <span className="flex flex-1 items-center gap-1.5" title={finishTitle}>
      <Icon className="shrink-0" glyph={clockGlyph} size={12} />
      <span className="flex flex-1">
        <span className="shrink-0 tabular-nums">{time}</span>
        <span className="w-0 min-w-0 flex-1 truncate max-md:hidden">
          &nbsp;{FINISH_WORDS}
        </span>
      </span>
    </span>
  ) : null;
  const eye = (
    <ToggleEye
      code={item.code}
      episode={episode}
      season={item.season}
      seriesId={item.seriesId}
      title={item.title}
    />
  );
  const toGo = toGoLabel(item.toGo);
  const href = showPath(item.seriesId, item.slug);
  return (
    <LaneRow
      code={item.code}
      count={toGo}
      end={eye}
      facts={facts}
      href={href}
      layout={ALMOST_DONE_ROW}
      poster={poster}
      progress={progress}
      title={item.title}
    />
  );
}
