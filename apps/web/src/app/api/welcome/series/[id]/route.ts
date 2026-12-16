import type { NextRequest } from 'next/server';
import * as v from 'valibot';

import { isTmdbId } from '@/app/api/handlers';
import { isUnavailable } from '@/lib/cache/unavailable';
import {
  loadRating,
  loadRatingAndStream,
  loadShow,
} from '@/lib/series/pageLoaders';
import { loadRegionProviders } from '@/lib/watchProviders/regionProviders';
import { welcomeCardOf } from '@/lib/welcome/card';
import { WelcomeScopeSchema } from '@/lib/welcome/suggestionsQuery';

import {
  notFoundJson,
  publicJson,
  unavailableJson,
} from '../../../cacheHeaders';

type Context = Readonly<{ params: Promise<{ id: string }> }>;

/**
 * `GET /api/welcome/series/:id?region=`: the welcome card's series
 * (`WelcomeCard`: its seasons too, which the grid's tiles leave out), from
 * the series page's cached loaders; the age rating and where it streams in
 * the region, the member's own service picked on the client (`cardFor`), so
 * one answer per region. `services` is taken (older bundles send it) and
 * ignored. Never reads the session, so a hover's preload is the CDN's, not
 * a function's. A failed rating or where-to-watch read leaves that part out
 * and the answer lives only the outage life.
 */
export async function GET(req: NextRequest, { params }: Context) {
  const { id } = await params;
  const scope = v.safeParse(
    WelcomeScopeSchema,
    Object.fromEntries(req.nextUrl.searchParams),
  );
  if (!isTmdbId(id)) {
    return notFoundJson();
  }
  if (!scope.success) {
    return publicJson({ error: 'InvalidRequest' }, { status: 400 });
  }
  const seriesId = Number(id);
  const { region } = scope.output;
  const [show, rating, meta] = await Promise.all([
    loadShow(seriesId),
    loadRating(seriesId),
    Promise.all([
      loadRatingAndStream(seriesId, region),
      loadRegionProviders(region),
    ]).catch(() => null),
  ]);
  if (isUnavailable(show)) {
    return unavailableJson();
  }
  if (show.status === 'not-found') {
    return notFoundJson('short');
  }
  const [streams, listed] = meta ?? [null, []];
  const card = welcomeCardOf(show.series, {
    ageRating: streams?.rating ?? null,
    rating: isUnavailable(rating) ? null : rating,
    where: streams && { listed, stream: streams.stream },
  });
  const whole = meta !== null && !isUnavailable(rating);
  return publicJson(card, { life: whole ? 'short' : 'unavailable' });
}
