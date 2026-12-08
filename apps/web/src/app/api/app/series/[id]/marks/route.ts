import {
  type AppSeriesMarkInput,
  AppSeriesMarkInputSchema,
  type AppSeriesMe,
} from '@tvseri.es/schemas';
import * as v from 'valibot';

import { isNoProfile } from '@/lib/actions/noProfile';
import { regionFromParam } from '@/lib/geo';
import { writeMarks } from '@/lib/marking/server/write';
import { appError, appRoute } from '../../../_lib/appRoute';
import { seriesFor } from '../../../_lib/series/seriesFor';
import { answerSeriesMe } from '../../../_lib/series/viewerParts';

type Context = Readonly<{ params: Promise<{ id: string }> }>;

function toCommand(seriesId: number, input: AppSeriesMarkInput) {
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
      return { kind: 'mark-next' as const, seriesId };
    case 'set-in-list':
      return {
        kind: 'set-in-list' as const,
        list: input.list,
        seriesId,
        value: input.value,
      };
    case 'prefs':
      return { kind: 'prefs' as const, patch: input.patch, seriesId };
  }
}

/**
 * The native app's marking write door for one series: validates the command,
 * runs the web's shared marking core (`writeMarks`), and answers with the
 * refreshed `AppSeriesMe` so the client reconciles in one round-trip.
 */
export const POST = appRoute(
  async (viewer, req, { params }: Context): Promise<AppSeriesMe | Response> => {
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
    const fallbackRegion = regionFromParam(
      req.nextUrl.searchParams.get('region'),
    );
    const result = await writeMarks(
      viewer,
      toCommand(series.id, parsed.output),
      {
        region: async (user) => user.country || fallbackRegion,
        series: Promise.resolve(series),
      },
    );
    if (isNoProfile(result)) {
      return appError('Failed', 502);
    }
    if (!result.ok) {
      if (result.error === 'invalid') {
        return appError('InvalidRequest', 400);
      }
      if (result.error === 'unauthenticated') {
        return appError('Unauthorized', 401);
      }
      return appError('Failed', 502);
    }
    return answerSeriesMe(viewer, series, fallbackRegion);
  },
);
