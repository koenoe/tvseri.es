import type { NextRequest } from 'next/server';
import * as v from 'valibot';

import { isTmdbId } from '@/app/api/handlers';
import { isUnavailable } from '@/lib/cache/unavailable';
import {
  loadRating,
  loadRatingAndWhere,
  loadShow,
} from '@/lib/series/pageLoaders';
import { welcomeCardOf } from '@/lib/welcome/card';
import { servicesIn } from '@/lib/welcome/suggestions';
import { WelcomeScopeSchema } from '@/lib/welcome/suggestionsQuery';

import {
  notFoundJson,
  publicJson,
  unavailableJson,
} from '../../../cacheHeaders';

type Context = Readonly<{ params: Promise<{ id: string }> }>;

/**
 * `GET /api/welcome/series/:id?region=&services=`: the welcome card's
 * series (`WelcomeCard`: its seasons too, which the grid's tiles leave
 * out), from the series page's cached loaders; the age rating and where it
 * streams for the region and services in the URL. Never reads the session,
 * so a hover's preload is the CDN's, not a function's. A failed rating or
 * where-to-watch read leaves that part out and the answer lives only the
 * outage life.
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
  const { region, services } = scope.output;
  const [show, rating, meta] = await Promise.all([
    loadShow(seriesId),
    loadRating(seriesId),
    servicesIn(region, services)
      .then((picked) => loadRatingAndWhere(seriesId, region, picked))
      .catch(() => null),
  ]);
  if (isUnavailable(show)) {
    return unavailableJson();
  }
  if (show.status === 'not-found') {
    return notFoundJson('short');
  }
  const card = welcomeCardOf(show.series, {
    ageRating: meta?.rating ?? null,
    rating: isUnavailable(rating) ? null : rating,
    where: meta?.where ?? null,
  });
  const whole = meta !== null && !isUnavailable(rating);
  return publicJson(card, { life: whole ? 'short' : 'unavailable' });
}
