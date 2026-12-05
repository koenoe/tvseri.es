import type { TvSeries } from '@tvseri.es/schemas';

import { detectDominantColorsFromImages } from '@/lib/detectDominantColorFromImage';
import { fetchTvSeriesImages } from '@/lib/tmdb/series';
import { logWarn } from '@/utils/logWarn';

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

/**
 * By backdrop path, for the moments drawn under a shade of their backdrop's
 * colour (Did you know, the Countdown). Detected once per image and stored for
 * good, so a day's build mostly reads them; a failed detection leaves the path
 * out (the card keeps its near-black shade), never the moment.
 */
export const backdropColorsOf = (
  shows: ReadonlyArray<TvSeries>,
): Promise<ReadonlyMap<string, string>> =>
  detectDominantColorsFromImages({
    paths: shows.flatMap((series) =>
      series.backdropPath ? [series.backdropPath] : [],
    ),
    size: 'w780',
  }).catch((error: unknown) => {
    logWarn('Backdrop colours failed, the cards keep their shade', error);
    return new Map<string, string>();
  });

/** List items carry '#000000': unknown. */
export const withBackdropColor = (
  series: TvSeries,
  backdropPath: string | undefined,
  colors: ReadonlyMap<string, string>,
): TvSeries => {
  const color = backdropPath ? colors.get(backdropPath) : undefined;
  return color ? { ...series, backdropColor: color } : series;
};
