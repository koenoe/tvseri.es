import {
  episodeCode,
  type Overview,
  parseEpisodeCode,
  seasonCode,
} from '@tvseri.es/schemas';
import { formatRuntime } from '@tvseri.es/utils';
import { useCallback } from 'react';

import LaneRow from '@/components/lane-row/LaneRow';
import type {
  LaneRowGhostLayout,
  LaneRowLayout,
} from '@/components/lane-row/laneRowLayout';
import RowRemote from '@/components/remote/RowRemote';
import { calendarGlyph, clockGlyph } from '@/components/ui/icon/glyphs';
import LanePoster from '@/components/ui/lane/LanePoster';
import MetaItem from '@/components/ui/meta/MetaItem';
import { formatWhen } from '@/lib/format/when';
import { useSeriesAnswer } from '@/lib/marking/hooks';
import { openEpisodes } from '@/lib/marking/progress';
import type { SeriesBase } from '@/lib/marking/types';
import showPath from '@/lib/routing/showPath';
import ToggleEye from '../../blocks/ToggleEye';
import SeasonCompleteLine from './SeasonCompleteLine';

type Item = Overview['outNow'][number];

/*
 * Out now's rows on the shared lane row (the ghost row takes the same).
 */
export const OUT_NOW_ROW: LaneRowLayout = {
  code: 'meta',
  // one line: the runtime, then the date, drop whole before one is cut
  meta: 'h-[22px]',
  metaFit: 'drop',
  row: 'flex min-w-0 items-center gap-3',
  text: 'flex min-w-0 flex-1 flex-col gap-[7px]',
  textAs: 'span',
  title: 'min-w-0 truncate text-body-sm font-semibold',
};

export const OUT_NOW_ROW_GHOST: LaneRowGhostLayout = { row: OUT_NOW_ROW.row };

export const OUT_NOW_CONTROLS = 'flex shrink-0 gap-2';

/**
 * A full season's next to watch (`S02E02`): its first aired episode with no
 * mark, once the show is seeded (the eye's intent, the ⋯'s Remote); null
 * when none is left. Its first episode may be watched already, so the eye
 * never guesses E01: it would light up on the seed and a press would
 * unmark it.
 */
function useSeasonNextUp(seriesId: number, season: number) {
  const answer = useCallback(
    (view: SeriesBase | undefined) => {
      const next = view
        ? openEpisodes(view).find((ref) => ref.seasonNumber === season)
        : undefined;
      return next ? episodeCode(next) : null;
    },
    [season],
  );
  return useSeriesAnswer(seriesId, answer);
}

/**
 * One Out now row: a new episode, or a season on the day it completes. The
 * eye marks the new episode, or the season's next to watch
 * (`useSeasonNextUp`; E01 until the show is seeded).
 */
export default function OutNowRow({
  item,
  now,
}: Readonly<{ item: Item; now: number }>) {
  const isSeason = item.kind === 'season-complete';
  const code = isSeason ? seasonCode(item.season) : (item.code ?? '');
  const seasonNext = useSeasonNextUp(item.seriesId, item.season);
  const markCode = isSeason ? (seasonNext ?? `${code}E01`) : (item.code ?? '');
  const markEpisode = parseEpisodeCode(markCode)?.episodeNumber ?? 1;
  const seasonEpisodes = item.episodes ?? 0;
  const poster = <LanePoster src={item.posterImage} width={34} />;
  // A season the show's cancellation cut short is as complete as it gets
  const seasonLabel = item.cancelled
    ? `Season ${item.season} complete · cancelled`
    : 'Full season';
  const facts = isSeason ? (
    <span className="truncate text-caption font-medium text-cyan">
      {seasonLabel}
    </span>
  ) : (
    <>
      <MetaItem icon={calendarGlyph}>
        {formatWhen(new Date(item.airDate), now)}
      </MetaItem>
      <MetaItem icon={clockGlyph}>
        {formatRuntime(item.runtimeMinutes)}
      </MetaItem>
    </>
  );
  const footnote = isSeason ? (
    <SeasonCompleteLine
      episodes={seasonEpisodes}
      runtimeMinutes={item.runtimeMinutes}
    />
  ) : null;
  const controls = (
    <span className={OUT_NOW_CONTROLS}>
      <ToggleEye
        code={markCode}
        episode={markEpisode}
        season={item.season}
        seriesId={item.seriesId}
        title={item.title}
      />
      <RowRemote
        // a new episode out: the show airs, so B's slot is kept
        mayWait={item.kind === 'episode'}
        season={item.season}
        seriesId={item.seriesId}
        slug={item.slug}
        title={item.title}
      />
    </span>
  );
  const href = showPath(item.seriesId, item.slug);
  return (
    <LaneRow
      code={code}
      end={controls}
      facts={facts}
      footnote={footnote}
      href={href}
      layout={OUT_NOW_ROW}
      poster={poster}
      title={item.title}
    />
  );
}
