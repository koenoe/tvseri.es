import {
  type AppSeriesMarkInput,
  AppSeriesMarkInputSchema,
  type AppSeriesMarkResult,
  type EpisodeRef,
} from '@tvseri.es/schemas';
import { unstable_rethrow } from 'next/navigation';
import * as v from 'valibot';

import { isAccountGone } from '@/auth/me';
import { isNoProfile } from '@/lib/actions/noProfile';
import { regionFromParam } from '@/lib/geo';
import { nextEpisode } from '@/lib/marking/progress';
import { writeMarks } from '@/lib/marking/server/write';
import type { SeriesBase } from '@/lib/marking/types';
import { appError, appRoute } from '../../../_lib/appRoute';
import { answerMark } from '../../../_lib/series/markAnswer';
import { timeZoneOf } from '../../../_lib/series/markToast';
import { seriesFor } from '../../../_lib/series/seriesFor';
import { viewerViewOf } from '../../../_lib/series/viewerView';

type Context = Readonly<{ params: Promise<{ id: string }> }>;

/** The episode Mark next marks: Next up in the marks just read; null when none is left */
const nextOf = (prior: SeriesBase) => {
  const next = nextEpisode(prior);
  return (
    next && {
      episodeNumber: next.episodeNumber,
      seasonNumber: next.seasonNumber,
    }
  );
};

function toCommand(
  seriesId: number,
  input: AppSeriesMarkInput,
  next: EpisodeRef | null,
) {
  switch (input.kind) {
    case 'mark-episodes':
      return {
        episodes: input.episodes,
        kind: 'mark-episodes' as const,
        seriesId,
      };
    case 'unmark-episodes':
      return {
        episodes: input.episodes,
        kind: 'unmark-episodes' as const,
        seriesId,
      };
    case 'mark-scope':
      return {
        kind: 'mark-scope' as const,
        seasonNumber: input.seasonNumber,
        seriesId,
        when: input.when,
      };
    case 'unmark-scope':
      return {
        kind: 'unmark-scope' as const,
        seasonNumber: input.seasonNumber,
        seriesId,
      };
    case 'mark-next':
      // as `writeMarks`' own mark-next, from the marks this route read
      // already instead of reading them again
      return next
        ? {
            episodes: [{ ...next, when: { kind: 'now' as const } }],
            kind: 'mark-episodes' as const,
            seriesId,
          }
        : null;
    case 'set-in-list':
      return {
        kind: 'set-in-list' as const,
        list: input.list,
        seriesId,
        value: input.value,
      };
    case 'prefs':
      return { kind: 'prefs' as const, patch: input.patch, seriesId };
    case 'stop-at':
      return { kind: 'stop-at' as const, seriesId, upTo: input.upTo };
  }
}

const failure = (error: string) =>
  error === 'invalid'
    ? appError('InvalidRequest', 400)
    : error === 'unauthenticated'
      ? appError('Unauthorized', 401)
      : appError('Failed', 502);

/**
 * A saved write whose answer didn't load: the app must not read it as
 * refused and take it back, nor ask again and write it twice. Only a gone
 * account still signs out.
 */
function unanswered(error: unknown): Response {
  unstable_rethrow(error);
  if (isAccountGone(error)) {
    throw error;
  }
  console.error('[app] mark saved, its answer failed', error);
  return appError('Saved', 502);
}

/**
 * The native app's marking write door for one series: validates the command,
 * runs the web's shared marking core (`writeMarks`), and answers with what
 * the write changed (`AppSeriesMarkResult`): the series, its touched
 * seasons, where it sits now, the toast and the Undo. The viewer's marks are
 * read once before the write (for the Undo and the toast) and once after it.
 */
export const POST = appRoute(
  async (
    viewer,
    req,
    { params }: Context,
  ): Promise<AppSeriesMarkResult | Response> => {
    const series = await seriesFor((await params).id);
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return appError('InvalidRequest', 400);
    }
    const parsed = v.safeParse(AppSeriesMarkInputSchema, body);
    if (!parsed.success) {
      return appError('InvalidRequest', 400);
    }
    const query = req.nextUrl.searchParams;
    const fallbackRegion = regionFromParam(query.get('region'));
    // a failed read refuses the write, as the web refuses a show whose
    // marks didn't load: an Undo is only as good as what it read
    const prior = await viewerViewOf(viewer, series);
    const marked = parsed.output.kind === 'mark-next' ? nextOf(prior) : null;
    const command = toCommand(series.id, parsed.output, marked);
    if (command) {
      const result = await writeMarks(viewer, command, {
        region: async (user) => user.country || fallbackRegion,
        series: Promise.resolve(series),
      });
      if (isNoProfile(result)) {
        return appError('Failed', 502);
      }
      if (!result.ok) {
        return failure(result.error);
      }
    }
    const answer = answerMark({
      fallbackRegion,
      input: parsed.output,
      marked,
      prior,
      series,
      timeZone: timeZoneOf(query.get('tz')),
      viewer,
    });
    // with nothing written (Mark next with nothing left), a failed read is
    // only a failed read
    return command ? answer.catch(unanswered) : answer;
  },
);
