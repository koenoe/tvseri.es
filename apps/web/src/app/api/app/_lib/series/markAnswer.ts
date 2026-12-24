import 'server-only';

import {
  type AppSeriesMarkInput,
  type AppSeriesMarkResult,
  type EpisodeRef,
  episodeCode,
  type SeriesDetails,
} from '@tvseri.es/schemas';

import type { ViewerContext } from '@/auth/viewerContext';
import { lastWatchedService } from '@/components/up-next/upNextCopy';
import { nextEpisode, parseCode } from '@/lib/marking/progress';
import { fetchSeriesStatusAndState } from '@/lib/marking/server/api';
import { sameRecord } from '@/lib/marking/state';
import type { SeriesBase } from '@/lib/marking/types';
import { loadAiringBingeOrNull } from '@/lib/series/loaders';

import { upNextFactsOf } from '../home/itemMappers';
import { toastOf } from './markToast';
import { undoOf } from './markUndo';
import { viewerSeasons } from './seasonAnswers';
import { answerSeriesMe } from './viewerParts';
import { viewerViewOf } from './viewerView';

/**
 * The seasons whose wall a write changed, in order: an episode's mark or
 * skip, Next up moving in or out (the wall draws it), a wait started or
 * ended (the header says so)
 */
function touchedSeasons(
  prior: SeriesBase,
  after: SeriesBase,
): ReadonlyArray<number> {
  const seasons = new Set<number>();
  const add = (code: string) => {
    const ref = parseCode(code);
    if (ref) {
      seasons.add(ref.seasonNumber);
    }
  };
  const codes = new Set([
    ...Object.keys(prior.watched),
    ...Object.keys(after.watched),
  ]);
  for (const code of codes) {
    const was = prior.watched[code];
    if (!was || !sameRecord(was, after.watched[code])) {
      add(code);
    }
  }
  const wasSkipped = new Set(prior.skipped);
  const isSkipped = new Set(after.skipped);
  for (const code of [...wasSkipped, ...isSkipped]) {
    if (wasSkipped.has(code) !== isSkipped.has(code)) {
      add(code);
    }
  }
  const next = [nextEpisode(prior), nextEpisode(after)];
  if ((next[0] && episodeCode(next[0])) !== (next[1] && episodeCode(next[1]))) {
    for (const ref of next) {
      if (ref) {
        seasons.add(ref.seasonNumber);
      }
    }
  }
  const waits = [
    prior.prefs?.waitSeason?.season,
    after.prefs?.waitSeason?.season,
  ];
  if (waits[0] !== waits[1]) {
    for (const season of waits) {
      if (season !== undefined) {
        seasons.add(season);
      }
    }
  }
  return [...seasons].sort((a, b) => a - b);
}

type Written = Readonly<{
  viewer: ViewerContext;
  series: SeriesDetails;
  input: AppSeriesMarkInput;
  /** The viewer's marks read before the write */
  prior: SeriesBase;
  /** What `mark-next` marked (null: nothing was left) */
  marked: EpisodeRef | null;
  /** `?region=`: where the phone is */
  regionParam: string | null;
  timeZone: string;
}>;

/**
 * The answer to a saved write: one read of the viewer's marks after it
 * (with the series' state, `?include=state`), which draws the series and
 * every touched season (one cached wall read each); Undo and the toast
 * come from the marks before and after it.
 */
export async function answerMark({
  input,
  marked,
  prior,
  regionParam,
  series,
  timeZone,
  viewer,
}: Written): Promise<AppSeriesMarkResult> {
  const status = fetchSeriesStatusAndState(viewer.accessToken, series.id);
  status.catch(() => undefined);
  const view = viewerViewOf(viewer, series, status);
  // the touched seasons are drawn as soon as the marks are in, beside the
  // series' other reads
  const touched = view.then((after) =>
    viewerSeasons(series, touchedSeasons(prior, after), after),
  );
  touched.catch(() => undefined);
  const [after, me, binge, seasons, { state }] = await Promise.all([
    view,
    answerSeriesMe(viewer, series, regionParam, view),
    loadAiringBingeOrNull(series.id),
    touched,
    status,
  ]);
  const before = { after, marked, prior };
  const placed = state?.series[String(series.id)];
  const now = Date.now();
  return {
    placement:
      state && placed
        ? {
            counts: state.counts,
            lastWatchedService: placed.upNext
              ? lastWatchedService(placed.upNext)
              : null,
            series: placed,
            upNextFacts: placed.upNext
              ? upNextFactsOf(placed.upNext, now)
              : null,
          }
        : null,
    seasons: seasons.map(({ season }) => season),
    series: me,
    toast: toastOf({
      ...before,
      binge,
      episodeTitle: (ref) =>
        seasons
          .find(({ season }) => season.number === ref.seasonNumber)
          ?.episodes.episodes.find(
            (episode) => episode.episodeNumber === ref.episodeNumber,
          )?.title,
      input,
      now,
      timeZone,
      title: series.title,
    }),
    undo: undoOf(input, before)?.slice() ?? null,
  };
}
