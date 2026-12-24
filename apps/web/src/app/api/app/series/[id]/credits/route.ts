import type { AppCredits } from '@tvseri.es/schemas';

import { isTmdbId } from '@/app/api/handlers';
import { ApiError } from '@/lib/api/client';
import { isUnavailable } from '@/lib/cache/unavailable';
import type { CastCrewPerson } from '@/lib/series/castAndCrew';
import {
  countPeople,
  peopleCount,
  toCastAndCrew,
} from '@/lib/series/castAndCrew';
import { loadSeriesCredits } from '@/lib/series/loaders';

import { publicAppRoute } from '../../../_lib/appRoute';
import { seriesFor } from '../../../_lib/series/seriesFor';

type Context = Readonly<{ params: Promise<{ id: string }> }>;

const toPerson = ({ id, image, name, role }: CastCrewPerson) => ({
  id,
  image,
  name,
  role,
});

/**
 * The cast and crew sheet: the web's sheet (`toCastAndCrew`, IMDb's
 * sections) from the same cached credits read, asked for only when the
 * sheet opens. Credits that didn't load are a failed read.
 */
export const GET = publicAppRoute(
  'short',
  async (_req, { params }: Context): Promise<AppCredits> => {
    const { id } = await params;
    const [series, credits] = await Promise.all([
      seriesFor(id),
      isTmdbId(id) ? loadSeriesCredits(Number(id)) : null,
    ]);
    if (isUnavailable(credits)) {
      throw new ApiError(503, 'Unavailable');
    }
    const cast = credits?.cast ?? [];
    const crew = credits?.crew ?? [];
    const sheet = toCastAndCrew(series.createdBy, cast, crew);
    return {
      cast: sheet.cast.map(toPerson),
      count: peopleCount(countPeople(series.createdBy, cast, crew)),
      crew: sheet.crew.map((section) => ({
        people: section.people.map(toPerson),
        title: section.title,
      })),
    };
  },
);
