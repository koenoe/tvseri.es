import { privateJson } from '@/app/api/_lib/answers';
import { isUnavailable } from '@/lib/cache/unavailable';
import {
  loadRating,
  loadRatingAndWhere,
  loadShow,
} from '@/lib/series/pageLoaders';
import { welcomeCardOf } from '@/lib/welcome/card';

import { isTmdbId, ownPagesRoute } from '../../../../handlers';
import { welcomeViewer } from '../../_lib/welcomeViewer';

type Context = Readonly<{ params: Promise<{ id: string }> }>;

/**
 * `GET /api/me/welcome/series/:id`: the welcome card's series
 * (`WelcomeCard`), from the series page's cached loaders; the age rating
 * and where it streams for the member's region and services. A failed
 * rating or where-to-watch read leaves that part out, never the card.
 */
export const GET = ownPagesRoute(async (viewer, req, { params }: Context) => {
  const { id } = await params;
  if (!isTmdbId(id)) {
    return privateJson({ error: 'Not found' }, 404);
  }
  const seriesId = Number(id);
  const [show, rating, member] = await Promise.all([
    loadShow(seriesId),
    loadRating(seriesId),
    welcomeViewer(viewer, req),
  ]);
  if (member instanceof Response) {
    return member;
  }
  if (isUnavailable(show)) {
    return privateJson({ error: 'Unavailable' }, 503);
  }
  if (show.status === 'not-found') {
    return privateJson({ error: 'Not found' }, 404);
  }
  const meta = await loadRatingAndWhere(
    seriesId,
    member.region,
    member.providers,
  ).catch(() => ({ rating: null, where: null }));
  return Response.json(
    welcomeCardOf(show.series, {
      ageRating: meta.rating,
      rating: isUnavailable(rating) ? null : rating,
      where: meta.where,
    }),
  );
});
