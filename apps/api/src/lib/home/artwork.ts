import type { TvSeries } from '@tvseri.es/schemas';

import { fetchTvSeriesImages } from '@/lib/tmdb/series';

export const hasArtwork = (series: TvSeries) =>
  !!series.posterImage && !!series.backdropImage;

/**
 * TMDB's logo in its own language, when it has one; a show without one, or
 * whose images can't be read, comes back as it was and the card writes the
 * title.
 */
export const withTitleTreatment = async (
  series: TvSeries,
): Promise<TvSeries> => {
  const images = await fetchTvSeriesImages(
    series.id,
    series.originalLanguage,
  ).catch(() => undefined);
  const logo = images?.titleTreatment[0];
  if (!logo) {
    return series;
  }
  const { titleTreatmentAspectRatio: _, ...rest } = series;
  return {
    ...rest,
    ...(logo.width > 0 &&
      logo.height > 0 && {
        titleTreatmentAspectRatio: logo.width / logo.height,
      }),
    titleTreatmentImage: logo.url,
  };
};
